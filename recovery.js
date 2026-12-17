// A Supabase PKCE callback carries a one-time code. Keep it out of browser history.
const callback = new URLSearchParams(location.search);
const code = callback.get('code');
const failed = callback.has('error') || callback.has('error_code') || !!location.hash;
if (location.search || location.hash) history.replaceState(null, '', location.pathname);

const $ = selector => document.querySelector(selector);
const words = {
  en: {
    request: 'Forgot your password?', requestHint: 'Enter the email you use for Deskora. We’ll send a link to reset your password.',
    sent: 'Check your email', sentHint: 'If this address has an account, a reset link is on its way. Open the latest link in this same browser on this device.',
    checking: 'Checking your link…', checkingHint: 'This will only take a moment.',
    choose: 'Choose a new password', chooseHint: 'Use at least 8 characters and a password you haven’t used for Deskora before.',
    done: 'Password updated', doneHint: 'Sign in again with your new password.',
    invalid: 'Link unavailable', invalidHint: 'Request a new link and open it in the same browser you used to request it.',
    disabled: 'Password reset unavailable', disabledHint: 'Email recovery is available when Deskora is connected to Supabase.',
    email: 'Work email', password: 'New password', repeat: 'Confirm new password',
    send: 'Send reset link', save: 'Update password', pending: 'Please wait…',
    again: 'Request a new link', back: 'Back to sign in', signIn: 'Sign in',
    mismatch: 'The passwords don’t match.', invalidEmail: 'Enter a valid email address.',
    changePassword: 'Choose a different, stronger password with at least 8 characters.',
    authRateLimit: 'Too many requests. Please wait before trying again.',
    unavailable: 'Something went wrong. Please try again later.'
  },
  ar: {
    request: 'نسيت كلمة المرور؟', requestHint: 'أدخل البريد الإلكتروني الذي تستخدمه في ديسكورا لنرسل لك رابط إعادة تعيين كلمة المرور.',
    sent: 'تحقّق من بريدك الإلكتروني', sentHint: 'إذا كان لديك حساب بهذا البريد، سيصلك رابط لإعادة تعيين كلمة المرور. افتح أحدث رابط في المتصفّح نفسه على هذا الجهاز.',
    checking: 'نتحقق من الرابط…', checkingHint: 'سيستغرق ذلك لحظات.',
    choose: 'اختر كلمة مرور جديدة', chooseHint: 'استخدم 8 أحرف على الأقل واختر كلمة مرور لم تستخدمها في ديسكورا من قبل.',
    done: 'تم تغيير كلمة المرور', doneHint: 'سجّل الدخول مجددًا باستخدام كلمة المرور الجديدة.',
    invalid: 'الرابط غير متاح', invalidHint: 'اطلب رابطًا جديدًا وافتحه في المتصفّح نفسه الذي طلبته منه.',
    disabled: 'استعادة كلمة المرور غير متاحة', disabledHint: 'تتطلب الاستعادة بالبريد الإلكتروني ربط ديسكورا بخدمة Supabase.',
    email: 'بريد العمل الإلكتروني', password: 'كلمة المرور الجديدة', repeat: 'تأكيد كلمة المرور الجديدة',
    send: 'إرسال رابط الاستعادة', save: 'تغيير كلمة المرور', pending: 'لحظة من فضلك…',
    again: 'طلب رابط جديد', back: 'العودة لتسجيل الدخول', signIn: 'تسجيل الدخول',
    mismatch: 'كلمتا المرور غير متطابقتين.', invalidEmail: 'أدخل بريدًا إلكترونيًا صالحًا.',
    changePassword: 'اختر كلمة مرور مختلفة وأقوى تتكوّن من 8 أحرف على الأقل.',
    authRateLimit: 'طلبات كثيرة. انتظر قليلًا قبل المحاولة مجددًا.',
    unavailable: 'حدث خطأ. حاول مجددًا لاحقًا.'
  }
};

let language = localStorage.getItem('deskora-language') === 'ar' ? 'ar' : 'en';
let stage = 'checking';
let error = '';
let busy = false;
function render() {
  const copy = words[language];
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.title = copy[stage] + ' — Deskora';
  $('#authLanguageToggle').textContent = language === 'ar' ? 'English' : 'عربي';
  window.dispatchEvent(new Event('deskora:languagechange'));
  document.querySelectorAll('[data-text]').forEach(el => { el.textContent = copy[el.dataset.text]; });
  $('#title').textContent = copy[stage];
  $('#description').textContent = copy[stage + 'Hint'];
  $('#requestForm').hidden = stage !== 'request';
  $('#passwordForm').hidden = stage !== 'choose';
  $('#again').hidden = !['sent', 'invalid'].includes(stage);
  $('#lockIcon').toggleAttribute('hidden', ['sent', 'done'].includes(stage));
  $('#mailIcon').toggleAttribute('hidden', stage !== 'sent');
  $('#doneIcon').toggleAttribute('hidden', stage !== 'done');
  $('#back').className = stage === 'done' ? 'button amber' : 'recovery-link';
  if (stage === 'done') $('#back').textContent = copy.signIn;
  $('#error').textContent = copy[error] || '';
  document.querySelectorAll('form button').forEach(button => {
    button.disabled = busy;
    if (busy) button.textContent = copy.pending;
  });
}
$('#authLanguageToggle').onclick = () => {
  language = language === 'ar' ? 'en' : 'ar';
  localStorage.setItem('deskora-language', language);
  render();
};

async function submit(action, payload, next) {
  if (busy) return;
  busy = true;
  error = '';
  render();
  try {
    const response = await fetch('/api/' + action, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (response.ok && data.ok) {
      stage = next;
    } else if (['invalidLink', 'sameBrowser'].includes(data.code)) {
      stage = 'invalid';
    } else {
      error = ['authRateLimit', 'invalidEmail', 'changePassword'].includes(data.code) ? data.code : 'unavailable';
      if (stage !== 'request' && error !== 'changePassword') stage = 'invalid';
    }
  } catch {
    error = 'unavailable';
    if (stage !== 'request') stage = 'invalid';
  } finally {
    if (stage !== 'choose') $('#passwordForm').reset();
    busy = false;
    render();
    if (!error) $('#title').focus();
  }
}

$('#requestForm').onsubmit = event => {
  event.preventDefault();
  submit('forgot-password', { email: event.currentTarget.elements.email.value }, 'sent');
};
$('#passwordForm').onsubmit = event => {
  event.preventDefault();
  const { password, repeat } = event.currentTarget.elements;
  if (password.value !== repeat.value) {
    error = 'mismatch';
    render();
    return repeat.focus();
  }
  submit('reset-password', { password: password.value }, 'done');
};

async function start() {
  render();
  if (failed) { stage = 'invalid'; return render(); }
  if (code) return submit('verify-recovery', { code }, 'choose');
  try {
    const response = await fetch('/api/me');
    stage = (await response.json()).auth === 'supabase' ? 'request' : 'disabled';
  } catch {
    stage = 'disabled';
    error = 'unavailable';
  }
  render();
}
start();
