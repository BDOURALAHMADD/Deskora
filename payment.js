const $ = selector => document.querySelector(selector);
const plans = {
  Starter: {
    price: '$19',
    description: {
      en: 'For small teams getting customer support organized.',
      ar: 'للفرق الصغيرة التي تريد تنظيم دعم العملاء.'
    },
    benefits: {
      en: ['A shared support inbox', 'Arabic and English workspace', 'Clear ticket status and customer history'],
      ar: ['صندوق وارد مشترك للدعم', 'مساحة عمل بالعربية والإنجليزية', 'حالات واضحة للطلبات وسجل العملاء']
    }
  },
  Growth: {
    price: '$39',
    description: {
      en: 'For teams building a stronger customer support operation.',
      ar: 'للفرق التي تطور عمليات دعم العملاء لديها.'
    },
    benefits: {
      en: ['Everything in Starter', 'More room for your team', 'A clearer view of team conversations'],
      ar: ['كل مزايا الخطة المبتدئة', 'مساحة أكبر لفريقك', 'رؤية أوضح لمحادثات الفريق']
    }
  }
};
const copy = {
  en: {
    eyebrow: 'YOUR DESKORA PLAN', title: 'A better support day starts here.',
    intro: 'Review your plan, sign in, then start a 14-day demo trial.', backPlans: 'Back to plans', checkoutSteps: 'Checkout steps',
    stepPlan: 'Plan', stepAccount: 'Account', stepCheckout: 'Checkout', summary: 'PLAN SUMMARY',
    trialBadge: '14 days free', dueToday: 'Due today', planPrice: 'Listed plan price',
    noCharge: 'This demo does not collect money. Payment providers are not connected.',
    accountStep: 'STEP 2 · YOUR ACCOUNT', accountTitle: 'Sign in to continue',
    accountDescription: 'Your plan and trial will be saved to your Deskora account.',
    signIn: 'Sign in', createAccount: 'Create account',
    accountNote: 'After signing in, you’ll return here to finish the demo checkout.',
    checkoutStep: 'STEP 3 · DEMO CHECKOUT', paymentTitle: 'Choose a payment option',
    paymentDescription: 'Select a method to simulate the setup. Nothing will be charged.',
    method: 'Payment method', creditCard: 'Credit or debit card', cardBrands: 'Card demo · Mastercard',
    visaCard: 'Visa card demo', paypalDemo: 'PayPal demo selection',
    cardDemoNote: 'Test details stay in this page and are never sent to Deskora.',
    cardNumber: 'Card number', expiry: 'Expiry', securityCode: 'Security code',
    fillCard: 'Fill fake card details', cardReady: 'Test card ready',
    paypalSetup: 'PayPal is shown as a demo option; no PayPal sign-in or authorization will happen.',
    complete: 'Complete demo checkout', checkoutLegal: 'This starts a 14-day demo trial. No recurring payment is scheduled.',
    supportNote: 'Questions? Return to Deskora at any time.', footerTagline: 'Customer support, brought together.',
    demoWorkspace: 'Demo workspace', pageTitle: 'Choose your plan — Deskora',
    activeIntro: 'Your 14-day demo trial is running. Changing plans will keep its original end date.',
    expiredIntro: 'Your demo trial has ended. Live billing is not connected, so checkout cannot reactivate it.',
    trialActiveBadge: 'Trial active', trialEndedBadge: 'Trial ended', trialEndedButton: 'Trial ended',
    activeCheckoutLegal: 'Changing your plan will not reset the trial clock. No recurring payment is scheduled.',
    expiredCheckoutLegal: 'Payment providers are not connected. This demo cannot restart an expired trial.',
    error: 'Could not start the trial. Please try again.', trialEnded: 'This account’s 14-day demo trial has ended.',
    activeTrial: plan => `Your ${plan} demo trial is active. Its end date will stay the same if you change plans.`,
    expiredTrial: 'This account’s 14-day demo trial has ended.',
    success: 'Your 14-day trial is active. Opening your workspace…', alreadyActive: 'Your plan is saved. Opening your workspace…'
  },
  ar: {
    eyebrow: 'خطة ديسكورا', title: 'ابدأ يوم دعم أفضل من هنا.',
    intro: 'راجع خطتك، وسجّل الدخول، ثم ابدأ تجربة تجريبية لمدة 14 يومًا.', backPlans: 'العودة إلى الخطط', checkoutSteps: 'خطوات إتمام الطلب',
    stepPlan: 'الخطة', stepAccount: 'الحساب', stepCheckout: 'إتمام الطلب', summary: 'ملخص الخطة',
    trialBadge: '14 يومًا مجانًا', dueToday: 'المستحق اليوم', planPrice: 'سعر الخطة المدرج',
    noCharge: 'هذا العرض لا يجمع أي أموال. لم يتم ربط مزودي الدفع.',
    accountStep: 'الخطوة 2 · حسابك', accountTitle: 'سجّل الدخول للمتابعة',
    accountDescription: 'ستُحفظ خطتك وتجربتك في حساب ديسكورا الخاص بك.',
    signIn: 'تسجيل الدخول', createAccount: 'إنشاء حساب',
    accountNote: 'بعد تسجيل الدخول، ستعود إلى هنا لإكمال الطلب التجريبي.',
    checkoutStep: 'الخطوة 3 · طلب تجريبي', paymentTitle: 'اختر طريقة الدفع',
    paymentDescription: 'اختر طريقة لمحاكاة الإعداد. لن يتم تحصيل أي مبلغ.',
    method: 'طريقة الدفع', creditCard: 'بطاقة ائتمان أو خصم', cardBrands: 'بطاقة تجريبية · Mastercard',
    visaCard: 'بطاقة Visa تجريبية', paypalDemo: 'اختيار PayPal تجريبي',
    cardDemoNote: 'تبقى بيانات الاختبار في هذه الصفحة ولا تُرسل إلى ديسكورا.',
    cardNumber: 'رقم البطاقة', expiry: 'تاريخ الانتهاء', securityCode: 'رمز الأمان',
    fillCard: 'املأ بيانات بطاقة وهمية', cardReady: 'البطاقة التجريبية جاهزة',
    paypalSetup: 'يظهر PayPal كخيار تجريبي؛ لن يتم تسجيل الدخول أو التفويض لدى PayPal.',
    complete: 'إكمال الطلب التجريبي', checkoutLegal: 'يبدأ هذا تجربة تجريبية لمدة 14 يومًا. لا توجد دفعة متكررة مجدولة.',
    supportNote: 'هل لديك سؤال؟ يمكنك العودة إلى ديسكورا في أي وقت.', footerTagline: 'دعم العملاء، في مكان واحد.',
    demoWorkspace: 'مساحة عمل تجريبية', pageTitle: 'اختر خطتك — ديسكورا',
    activeIntro: 'تجربتك التجريبية لمدة 14 يومًا مفعّلة. تغيير الخطة لا يغيّر تاريخ انتهائها.',
    expiredIntro: 'انتهت تجربتك التجريبية. لم يتم ربط الدفع المباشر، لذا لا يمكن إعادة تفعيلها.',
    trialActiveBadge: 'التجربة مفعّلة', trialEndedBadge: 'انتهت التجربة', trialEndedButton: 'انتهت التجربة',
    activeCheckoutLegal: 'لن يؤدي تغيير الخطة إلى إعادة عدّاد التجربة. لا توجد دفعة متكررة مجدولة.',
    expiredCheckoutLegal: 'لم يتم ربط مزودي الدفع. لا يمكن لهذا العرض إعادة بدء تجربة منتهية.',
    error: 'تعذر بدء التجربة. حاول مجددًا.', trialEnded: 'انتهت التجربة التجريبية لهذا الحساب ومدتها 14 يومًا.',
    activeTrial: plan => `تجربة ${plan} مفعّلة. سيبقى تاريخ انتهائها كما هو عند تغيير الخطة.`,
    expiredTrial: 'انتهت التجربة التجريبية لهذا الحساب ومدتها 14 يومًا.',
    success: 'بدأت تجربتك لمدة 14 يومًا. جارٍ فتح مساحة العمل…', alreadyActive: 'تم حفظ خطتك. جارٍ فتح مساحة العمل…'
  }
};

const params = new URLSearchParams(location.search);
const requestedPlan = params.get('plan');
let pendingPlan = null;
try {
  const saved = JSON.parse(localStorage.getItem('deskora-pending-checkout') || 'null');
  if (saved && plans[saved.plan] && saved.expiresAt > Date.now()) pendingPlan = saved.plan;
  else localStorage.removeItem('deskora-pending-checkout');
} catch { localStorage.removeItem('deskora-pending-checkout'); }
let plan = plans[requestedPlan] ? requestedPlan : pendingPlan;
if (!plans[plan]) plan = 'Starter';
sessionStorage.setItem('deskora-pending-plan', plan);
localStorage.setItem('deskora-pending-checkout', JSON.stringify({ plan, expiresAt: Date.now() + 30 * 60 * 1000 }));
let language = localStorage.getItem('deskora-language') === 'ar' ? 'ar' : 'en';
let signedInUser = null;
let subscription = null;
let demoCardReady = false;

function destination() { return `/payment.html?plan=${encodeURIComponent(plan)}`; }
function formatPrice(value) { return `${value} ${language === 'ar' ? '/ لكل عضو / شهريًا' : '/ agent / month'}`; }
function render() {
  const words = copy[language];
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.title = words.pageTitle;
  document.querySelectorAll('[data-t]').forEach(element => { element.textContent = words[element.dataset.t]; });
  $('#languageToggle').textContent = language === 'ar' ? 'English' : 'عربي';
  $('#languageToggle').setAttribute('aria-label', language === 'ar' ? 'التبديل إلى الإنجليزية' : 'Switch to Arabic');
  $('.checkout-steps').setAttribute('aria-label', words.checkoutSteps);
  const selectedPlan = plans[plan];
  $('#planLabel').textContent = language === 'ar' ? (plan === 'Starter' ? 'المبتدئة' : 'النمو') : plan.toUpperCase();
  const priceElement = $('#price');
  const priceSuffix = document.createElement('small');
  priceSuffix.textContent = language === 'ar' ? '/ لكل عضو / شهريًا' : '/ agent / month';
  priceElement.replaceChildren(document.createTextNode(`${selectedPlan.price} `), priceSuffix);
  $('#regularPrice').textContent = formatPrice(selectedPlan.price);
  $('#description').textContent = selectedPlan.description[language];
  const benefits = $('#benefits');
  benefits.replaceChildren(...selectedPlan.benefits[language].map(item => {
    const line = document.createElement('li');
    line.textContent = item;
    return line;
  }));
  const next = destination();
  $('#signInLink').href = `/login.html?mode=login&next=${encodeURIComponent(next)}`;
  $('#createAccountLink').href = `/login.html?mode=signup&next=${encodeURIComponent(next)}`;
  $('.payment-header .brand').setAttribute('aria-label', language === 'ar' ? 'الصفحة الرئيسية لديسكورا' : 'Deskora home');
  const intro = $('.payment-intro');
  const badge = $('.trial-badge');
  const checkoutLegal = $('.checkout-legal');
  const completeButton = $('#completeCheckout');
  if (subscription?.status === 'expired') {
    intro.textContent = words.expiredIntro;
    badge.textContent = words.trialEndedBadge;
    checkoutLegal.textContent = words.expiredCheckoutLegal;
    completeButton.textContent = words.trialEndedButton;
    completeButton.disabled = true;
  } else if (subscription?.status === 'trialing') {
    intro.textContent = words.activeIntro;
    badge.textContent = words.trialActiveBadge;
    checkoutLegal.textContent = words.activeCheckoutLegal;
    completeButton.textContent = words.complete;
    completeButton.disabled = false;
  } else {
    intro.textContent = words.intro;
    badge.textContent = words.trialBadge;
    checkoutLegal.textContent = words.checkoutLegal;
    completeButton.textContent = words.complete;
    completeButton.disabled = false;
  }
  const currentTrial = $('#existingTrial');
  if (subscription) {
    currentTrial.textContent = subscription.status === 'trialing' ? words.activeTrial(subscription.plan) : words.expiredTrial;
    currentTrial.hidden = false;
  } else {
    currentTrial.hidden = true;
  }
  if ($('#fillCard')) $('#fillCard').textContent = demoCardReady ? words.cardReady : words.fillCard;
}

function setLanguage(next, persist = true) {
  language = next === 'ar' ? 'ar' : 'en';
  if (persist) localStorage.setItem('deskora-language', language);
  render();
  window.dispatchEvent(new CustomEvent('deskora:languagechange', { detail: { language } }));
}
$('#languageToggle').addEventListener('click', () => setLanguage(language === 'en' ? 'ar' : 'en'));
window.addEventListener('storage', event => {
  if (event.key === 'deskora-language') setLanguage(event.newValue || 'en', false);
});

document.querySelectorAll('input[name="method"]').forEach(input => input.addEventListener('change', () => {
  const isPaypal = input.value === 'paypal' && input.checked;
  $('#cardDemo').hidden = isPaypal;
  $('#paypalDemo').hidden = !isPaypal;
}));
$('#fillCard').addEventListener('click', () => {
  $('#cardNumber').value = '4242 4242 4242 4242';
  $('#cardExpiry').value = '12 / 30';
  $('#cardCvc').value = '123';
  demoCardReady = true;
  render();
});

$('#checkoutForm').addEventListener('submit', async event => {
  event.preventDefault();
  const method = new FormData(event.currentTarget).get('method');
  if (method !== 'paypal' && !demoCardReady) {
    $('#message').textContent = language === 'ar' ? 'اضغط على زر ملء بيانات البطاقة التجريبية للمتابعة.' : 'Fill the fake card details before continuing.';
    $('#message').classList.add('is-error');
    $('#fillCard').focus();
    return;
  }
  const button = $('#completeCheckout');
  const message = $('#message');
  button.disabled = true;
  message.textContent = '';
  message.classList.remove('is-error');
  try {
    const response = await fetch('/api/trial', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan, payment_method: method, demo_payment: true })
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      location.href = `/login.html?mode=login&next=${encodeURIComponent(destination())}`;
      return;
    }
    if (!response.ok) {
      if (response.status === 409) {
        subscription = { ...(subscription || {}), status: 'expired' };
        render();
        throw new Error(copy[language].trialEnded);
      }
      throw new Error(copy[language].error);
    }
    subscription = data.subscription || subscription;
    message.textContent = data.already_active ? copy[language].alreadyActive : copy[language].success;
    message.classList.remove('is-error');
    sessionStorage.removeItem('deskora-pending-plan');
    localStorage.removeItem('deskora-pending-checkout');
    setTimeout(() => { location.href = '/workspace.html#billing'; }, 1000);
  } catch (error) {
    message.textContent = error.message === copy[language].trialEnded ? error.message : copy[language].error;
    message.classList.add('is-error');
    button.disabled = subscription?.status === 'expired';
  }
});

render();
fetch('/api/me').then(response => response.json()).then(data => {
  signedInUser = data.user || null;
  subscription = data.subscription || null;
  if (signedInUser) {
    $('#guestGate').hidden = true;
    $('#checkoutForm').hidden = false;
    $('.checkout-card').setAttribute('aria-labelledby', 'checkoutTitleSigned');
  }
  render();
}).catch(() => {});
