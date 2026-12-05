import {state} from '../../shared/state.js';
import {validateAuth} from '../../shared/validate.js';
import {ApiError, api, refreshAccountData} from '../../data/api.js';
import {session,setSession} from '../../data/store.js';

export function authView(){const register=state.authPage==='register';return `<div class="auth"><section class="auth-left"><div class="brand"><span class="brand-mark">Q</span> Queue<b>Smart</b></div><div class="auth-content"><div class="eyebrow">Welcome to QueueSmart</div><h1>${register?'Create your account':'Less waiting. More doing.'}</h1><p class="muted">${register?'Join a queue from anywhere and stay informed every step of the way.':'Check wait times, join a queue, and know when it’s your turn.'}</p><form id="auth-form" novalidate><div id="form-error" role="alert"></div>${register?`<div class="field"><label for="name">Full name</label><input id="name" name="name" aria-describedby="name-error" maxlength="80" autocomplete="name" required placeholder="Your full name"><span class="error" id="name-error"></span></div>`:''}<div class="field"><label for="email">Email address</label><input id="email" name="email" aria-describedby="email-error" type="email" maxlength="254" autocomplete="email" required placeholder="you@example.com"><span class="error" id="email-error"></span></div><div class="field"><label for="password">Password</label><div class="password-input"><input id="password" name="password" aria-describedby="password-error" type="password" minlength="8" maxlength="72" autocomplete="${register?'new-password':'current-password'}" required placeholder="${register?'At least 8 characters':'Enter your password'}"><button type="button" class="password-toggle" data-password-toggle="password" aria-label="Show password" aria-pressed="false">Show</button></div><span class="error" id="password-error"></span></div>${register?`<div class="field"><label for="confirm">Confirm password</label><div class="password-input"><input id="confirm" name="confirm" aria-describedby="confirm-error" type="password" minlength="8" maxlength="72" autocomplete="new-password" required placeholder="Confirm your password"><button type="button" class="password-toggle" data-password-toggle="confirm" aria-label="Show confirmed password" aria-pressed="false">Show</button></div><span class="error" id="confirm-error"></span></div>`:''}<button class="btn btn-primary btn-block" type="submit">${register?'Create account':'Log in'} →</button></form><p class="auth-switch">${register?'Already have an account?':'New to QueueSmart?'} <button type="button" class="text-button" data-auth="${register?'login':'register'}">${register?'Log in':'Create an account'}</button></p></div></section><section class="auth-right"><div class="hero-copy"><div class="eyebrow" style="color:#9aebe0">A better way to wait</div><h2>Get in line.<br>Get on with life.</h2><p>One simple place to see available services, track your place, and receive timely updates.</p><div class="hero-mock"><div class="mock-top"><div><small class="muted">Your position</small><div class="mock-num">#4</div></div><span class="pill">● In queue</span></div><strong>Academic Advising</strong><div class="mock-line"></div><div class="mock-bottom"><span>Estimated wait: 18 min</span><span>Almost there</span></div></div></div></section></div>`}

export function togglePasswordVisibility(inputId, button) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const showing = input.type === 'password';
  input.type = showing ? 'text' : 'password';
  button.textContent = showing ? 'Hide' : 'Show';
  button.setAttribute('aria-pressed', String(showing));
  button.setAttribute('aria-label', `${showing ? 'Hide' : 'Show'} ${inputId === 'confirm' ? 'confirmed password' : 'password'}`);
}

function fieldError(id,message){const el=document.getElementById(id+'-error'),input=document.getElementById(id);if(el)el.textContent=message;if(input)input.setAttribute('aria-invalid',String(!!message))}

function showAuthErrors(fields, fallback) {
  for (const id of ['name','email','password','confirm']) fieldError(id, fields?.[id] || '');
  const box = document.getElementById('form-error');
  if (box) box.innerHTML = fallback && !fields?.email && !fields?.password && !fields?.name && !fields?.confirm
    ? `<div class="form-error">${fallback}</div>`
    : '';
}

export async function submitAuth(form,{render,toast}){
  const register=state.authPage==='register';
  const payload={
    register,
    name:register?form.elements.name.value:'',
    email:form.elements.email.value,
    password:form.elements.password.value,
    confirm:register?form.elements.confirm.value:''
  };
  const {values, errors}=validateAuth(payload);
  showAuthErrors(errors);
  if(Object.keys(errors).length) return;

  let data;
  try {
    const path = register ? '/api/auth/register' : '/api/auth/login';
    const body = register
      ? {name:values.name, email:values.email, password:values.password, confirm:values.confirm}
      : {email:values.email, password:values.password};
    data = await api(path, {method:'POST', body});
  } catch (error) {
    if (error instanceof ApiError) {
      showAuthErrors(error.fields, error.message);
      if (error.status === 401) {
        document.getElementById('form-error').innerHTML = `<div class="form-error">${error.message}</div>`;
      }
      return;
    }
    showAuthErrors(null, 'Could not reach the server. Try again.');
    return;
  }

  // Authentication has already succeeded at this point. Keep the new session even
  // if one of the dashboard requests is temporarily unavailable; otherwise a
  // successfully created account is misleadingly reported as a registration error.
  setSession({name:data.user.name, email:data.user.email, role:data.user.role, token:data.token});
  state.page = data.user.role === 'admin' ? 'admin-dashboard' : 'dashboard';
  try {
    await refreshAccountData();
    render();
    if (register) toast('Welcome to QueueSmart!');
  } catch {
    render();
    toast(register
      ? 'Account created. Some dashboard data could not be loaded; try refreshing.'
      : 'Signed in. Some dashboard data could not be loaded; try refreshing.');
  }
}

export async function logoutRemote() {
  try { await api('/api/auth/logout', {method:'POST'}); }
  catch { /* local session is cleared by the caller either way */ }
}

export async function restoreSession() {
  const data = await api('/api/auth/me');
  setSession({...data.user, token: session().token});
  await refreshAccountData();
}
