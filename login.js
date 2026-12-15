const $ = selector => document.querySelector(selector);
let mode = 'login';
let language = localStorage.getItem('deskora-language') || 'en';

const authCopy = {
  en: {
    backHome: 'Back to home ↗', eyebrow: 'YOUR TEAM, IN SYNC',
    storyTitle: 'Great support starts with a <em>clear view.</em>',
    storyCopy: 'Sign in to your shared inbox and pick up every customer conversation with the context you need.',
    emailChannel: '✉  Email', webChannel: '↗  Web requests',
    signIn: 'Sign in', createAccount: 'Create account', welcome: 'Welcome back',
    loginHint: 'Enter your details to continue to Deskora.',
    signupTitle: 'Set up your workspace', signupHint: 'Create an account for your team in a few seconds.',
    yourName: 'Your name', companyName: 'Company name', workEmail: 'Work email', password: 'Password',
    namePlaceholder: 'Alex Morgan', companyPlaceholder: 'Acme Studio', emailPlaceholder: 'you@company.com', passwordPlaceholder: 'At least 8 characters',
    tryDemo: 'Try the demo workspace', demoEmail: 'Email', demoPassword: 'Password', useDemo: 'Use demo account ↗',
    terms: 'By continuing, you agree to Deskora’s terms and privacy policy.',
    footerTagline: 'Customer support, brought together.', copyright: '© Deskora · Demo workspace',
    submitLogin: 'Sign in', submitSignup: 'Create workspace', signingIn: 'Signing in…', creating: 'Creating workspace…',
    languageButton: 'عربي', languageLabel: 'Switch to Arabic', homeLabel: 'Deskora home', pageTitle: 'Sign in — Deskora', genericError: 'Unable to continue. Please try again.',
    incorrectCredentials: 'Email or password is incorrect.', existingAccount: 'An account already exists for this email.', signupError: 'Enter your name, company, valid email, and a password with at least 8 characters.'
  },
  ar: {
    backHome: 'العودة للرئيسية ↗', eyebrow: 'فريقك، على تواصل',
    storyTitle: 'دعم أفضل يبدأ بـ <em>رؤية واضحة.</em>',
    storyCopy: 'سجّل الدخول إلى صندوق الوارد المشترك وتابع محادثات العملاء مع السياق الذي تحتاجه.',
    emailChannel: '✉  البريد الإلكتروني', webChannel: '↗  طلبات الويب',
    signIn: 'تسجيل الدخول', createAccount: 'إنشاء حساب', welcome: 'مرحبًا بعودتك',
    loginHint: 'أدخل بياناتك للمتابعة إلى ديسكورا.',
    signupTitle: 'أنشئ مساحة عملك', signupHint: 'أنشئ حسابًا لفريقك خلال ثوانٍ.',
    yourName: 'اسمك', companyName: 'اسم الشركة', workEmail: 'بريد العمل الإلكتروني', password: 'كلمة المرور',
    namePlaceholder: 'أحمد محمد', companyPlaceholder: 'شركة النور', emailPlaceholder: 'you@company.com', passwordPlaceholder: '8 أحرف على الأقل',
    tryDemo: 'جرّب مساحة العمل التجريبية', demoEmail: 'البريد الإلكتروني', demoPassword: 'كلمة المرور', useDemo: 'استخدم الحساب التجريبي ↗',
    terms: 'بالمتابعة، أنت توافق على شروط ديسكورا وسياسة الخصوصية.',
    footerTagline: 'دعم العملاء، في مكان واحد.', copyright: '© ديسكورا · مساحة تجريبية',
    submitLogin: 'تسجيل الدخول', submitSignup: 'إنشاء مساحة العمل', signingIn: 'جارٍ تسجيل الدخول…', creating: 'جارٍ إنشاء مساحة العمل…',
    languageButton: 'English', languageLabel: 'التبديل إلى الإنجليزية', homeLabel: 'الصفحة الرئيسية لديسكورا', pageTitle: 'تسجيل الدخول — ديسكورا', genericError: 'تعذر المتابعة. حاول مرة أخرى.',
    incorrectCredentials: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.', existingAccount: 'يوجد حساب مسجل بهذا البريد الإلكتروني.', signupError: 'أدخل اسمك واسم الشركة وبريدًا إلكترونيًا صالحًا وكلمة مرور من 8 أحرف على الأقل.'
  }
};

function translateAuth() {
  const copy = authCopy[language];
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.title = copy.pageTitle;
  document.querySelectorAll('[data-auth-copy]').forEach(element => {
    const value = copy[element.dataset.authCopy];
    if (value) element.textContent = value;
  });
  document.querySelectorAll('[data-auth-aria]').forEach(element => {
    const value = copy[element.dataset.authAria];
    if (value) element.setAttribute('aria-label', value);
  });
  const title = $('[data-auth-html="storyTitle"]');
  if (title) title.innerHTML = copy.storyTitle;
  $('#authLanguageToggle').textContent = copy.languageButton;
  $('#authLanguageToggle').setAttribute('aria-label', copy.languageLabel);
  window.dispatchEvent(new CustomEvent('deskora:languagechange', { detail: { language } }));
  $('#nameField input').placeholder = copy.namePlaceholder;
  $('#companyField input').placeholder = copy.companyPlaceholder;
  $('input[name="email"]').placeholder = copy.emailPlaceholder;
  $('input[name="password"]').placeholder = copy.passwordPlaceholder;
  const heading = $('#authHeading');
  heading.querySelector('h2').textContent = mode === 'login' ? copy.welcome : copy.signupTitle;
  heading.querySelector('p').textContent = mode === 'login' ? copy.loginHint : copy.signupHint;
  heading.classList.remove('auth-heading-enter');
  void heading.offsetWidth;
  heading.classList.add('auth-heading-enter');
  const submit = $('.auth-submit');
  submit.innerHTML = `${mode === 'login' ? copy.submitLogin : copy.submitSignup} <span>↗</span>`;
}

function setMode(next, animate = true) {
  const card = $('.auth-card');
  const startingHeight = card.getBoundingClientRect().height;
  if (animate) card.style.height = `${startingHeight}px`;
  mode = next;
  document.querySelectorAll('[data-auth-mode]').forEach(button => {
    button.classList.toggle('active', button.dataset.authMode === mode);
    button.setAttribute('aria-pressed', button.dataset.authMode === mode ? 'true' : 'false');
  });
  $('#nameField').hidden = mode === 'login';
  $('#companyField').hidden = mode === 'login';
  $('#nameField input').required = mode === 'signup';
  $('#companyField input').required = mode === 'signup';
  $('#authMessage').textContent = '';
  translateAuth();
  if (animate) {
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    card.style.height = 'auto';
    const naturalHeight = card.getBoundingClientRect().height;
    if (!reduceMotion && Math.abs(naturalHeight - startingHeight) > 1) {
      card.style.height = `${startingHeight}px`;
      void card.offsetHeight;
      card.style.height = `${naturalHeight}px`;
    } else card.style.height = '';
  }
}

document.querySelectorAll('[data-auth-mode]').forEach(button => {
  button.type = 'button';
  button.onclick = () => setMode(button.dataset.authMode);
});
$('#authLanguageToggle').onclick = () => {
  language = language === 'en' ? 'ar' : 'en';
  localStorage.setItem('deskora-language', language);
  translateAuth();
};
window.addEventListener('storage', event => {
  if (event.key !== 'deskora-language') return;
  language = event.newValue === 'ar' ? 'ar' : 'en';
  translateAuth();
});
$('#fillDemo').onclick = () => {
  $('#authForm').elements.email.value = 'admin@deskora.local';
  $('#authForm').elements.password.value = 'Deskora2026!';
  setMode('login');
};

if (new URLSearchParams(location.search).get('mode') === 'signup') mode = 'signup';
setMode(mode, false);

$('.auth-card').addEventListener('transitionend', event => {
  if (event.target === event.currentTarget && event.propertyName === 'height') {
    event.currentTarget.style.height = '';
  }
});

$('#authForm').onsubmit = async event => {
  event.preventDefault();
  const button = $('.auth-submit');
  const copy = authCopy[language];
  button.disabled = true;
  button.textContent = mode === 'login' ? copy.signingIn : copy.creating;
  $('#authMessage').textContent = '';
  try {
    const body = Object.fromEntries(new FormData(event.currentTarget));
    const response = await fetch(`/api/${mode === 'login' ? 'login' : 'signup'}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'Unable to continue.');
    const pendingPlan = sessionStorage.getItem('deskora-pending-plan');
    if (pendingPlan) {
      await fetch('/api/trial', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: pendingPlan })
      });
      sessionStorage.removeItem('deskora-pending-plan');
    }
    const next = new URLSearchParams(location.search).get('next');
    location.href = next && next.startsWith('/') && !next.startsWith('//') ? next : '/workspace.html';
  } catch (error) {
    const message = error.message || '';
    const isArabic = language === 'ar';
    $('#authMessage').textContent = /email or password is incorrect/i.test(message)
      ? (isArabic ? copy.incorrectCredentials : message)
      : /account already exists/i.test(message)
        ? (isArabic ? copy.existingAccount : message)
        : /enter your name, company/i.test(message)
          ? (isArabic ? copy.signupError : message)
          : (isArabic ? copy.genericError : message || copy.genericError);
    button.disabled = false;
    translateAuth();
  }
};

translateAuth();
fetch('/api/me').then(response => response.json()).then(data => {
  if (data.user) location.replace('/workspace.html');
}).catch(() => {});
