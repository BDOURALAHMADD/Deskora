const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
let tickets = [];
let selected = null;
let language = localStorage.getItem('deskora-language') || 'en';
let agentName = 'Support agent';
let subscription = null;
let trialCountdownTimer = null;
const sentimentCache = new Map();
const sentimentErrors = new Map();
let sentimentBlockedError = null;
let sentimentInFlight = null;
let sentimentQueueToken = 0;
let sentimentQueueRunning = false;
let visibleTickets = [];

const words = {
  en: {
    checkTone: 'Check tone', checkingTone: 'Checking tone…', emptyTone: 'Write a reply before checking tone.',
    useTone: 'Use improved reply', keepTone: 'Keep original', tonePreview: 'Suggested revision · Review before sending',
    toneHint: 'Send this draft to Gemini for a tone check', toneError: 'Tone check failed. Your draft is unchanged.',
    analyzingSentiment: 'Analyzing…', sentiment: 'Sentiment',
    sentimentAngry: 'Angry', sentimentNeutral: 'Neutral', sentimentHappy: 'Happy',
    sentimentError: 'Could not analyze sentiment. Try again.',
    sentimentTimeout: 'Sentiment analysis timed out. Please try again.',
    sentimentUnavailable: 'Sentiment analysis is unavailable (check GEMINI_API_KEY). You can still reply manually.',
    inbox: 'Inbox', customers: 'Customers', plans: 'Plans & billing', workspace: 'WORKSPACE', supportWorkspace: 'Support workspace',
    trialTitle: '✳ Your plan', trialDescription: 'Choose a plan to start your 14-day demo trial.', viewPlans: 'View plans ↗', member: 'Workspace member', signOut: 'Sign out', signOutTitle: 'Sign out', switchLanguage: 'Switch to Arabic', homeLabel: 'Deskora home',
    localBackend: 'Local demo backend', backDeskora: '← Back to Deskora', mondayQueue: 'MONDAY · SUPPORT QUEUE', greeting: 'Good morning',
    inboxDescription: 'Here’s what’s happening with your customer conversations.', newRequest: '＋ New request',
    openConversations: 'OPEN CONVERSATIONS', awaitingYou: 'AWAITING YOUR REPLY', resolvedToday: 'RESOLVED TODAY', satisfaction: 'CUSTOMER SATISFACTION',
    conversations: 'Conversations', stayUpdated: 'Stay on top of every customer message.', search: 'Search conversations…', allChannels: 'All channels', allStatuses: 'All statuses',
    open: 'Open', resolved: 'Resolved', email: 'Email', whatsapp: 'WhatsApp', webForm: 'Web form', noConversations: 'No conversations found.',
    chooseConversation: 'Choose a conversation.', reopen: 'Reopen', resolve: 'Resolve', ticketDetails: 'TICKET DETAILS', status: 'Status', channel: 'Channel', priority: 'Priority', normal: 'Normal',
    aiTitle: '✦ AI reply assist', aiDescription: 'Ticket context goes to Gemini. Review the draft before sending; AI never sends it automatically.', suggestReply: '✦ Suggest reply', drafting: 'Drafting…',
    useDraft: 'Add draft to reply', replyPlaceholder: 'Write a reply…', sendReply: 'Send reply →',
    customerRequest: 'CUSTOMER REQUEST', requestTitle: 'How can we help?', requestDescription: 'Your request will be saved to the Deskora demo inbox.', customersDescription: 'People who have contacted your team.', billingDescription: 'Find your team’s right fit.', subscriptionDescription: 'Your selected plan, trial end date, and time remaining.', subscriptionExpiredDescription: 'Your demo trial has ended. Live billing is not connected.', name: 'Name', emailLabel: 'Email', subject: 'Subject', message: 'Message',
    submitRequest: 'Submit request', closeDialog: 'Close request form', starter: 'STARTER', growth: 'GROWTH', perAgentMonth: '/ agent / month',
    starterDescription: 'For small teams getting support organized.', sharedInboxPlan: 'Shared inbox experience', bilingual: 'Arabic and English workspace', trialSelection: '14-day demo trial',
    chooseStarter: 'Choose Starter', growthDescription: 'For teams building a stronger support operation.', everythingStarter: 'Everything in Starter', moreRoom: 'More room for your team', startTrial: 'Start free trial',
    demoPlanNote: 'Demo checkout only. Payment providers are not connected.', tickets: 'Tickets',
    currentPlan: 'CURRENT PLAN', countMonths: 'Months', countDays: 'Days', countHours: 'Hours', countMinutes: 'Minutes', countSeconds: 'Seconds', activeTrialTitle: '✳ Your 14-day trial',
    paymentMethod: 'Demo payment method', methodCard: 'Credit or debit card', methodVisa: 'Visa', methodPaypal: 'PayPal', billingDemoNotice: 'Demo trial only. No payment is collected or scheduled, and the trial does not auto-renew.', billingInvoiceNote: 'Invoices: none for this demo trial.', growthRetentionNote: 'Growth is our highest plan. Keep it for everything in Starter, more room for your team, and clearer team conversations.',
    activePlanStatus: 'CURRENT PLAN', trialEndedStatus: 'TRIAL ENDED', currentPlanAction: 'Already subscribed', billingUnavailable: 'Live billing unavailable', highestPlan: 'Highest plan ✓',
    switchToPlan: plan => `Switch to ${plan}`,
    trialActiveTitle: 'Your 14-day trial is active', trialEnds: 'Trial ends', trialStarted: 'Trial started', trialExpiredHint: 'Your 14-day demo trial has ended.',
    subscriptionActiveBadge: 'TRIAL ACTIVE', subscriptionExpiredBadge: 'TRIAL ENDED',
    trialEndedNote: 'Your demo trial has ended. This local demo workspace remains available.', changePlan: 'Change plan', seePlans: 'View plans', activeSidebarTrial: 'Trial countdown · Plans & billing', expiredSidebarTrial: 'Your demo trial has ended.',
    aiTimeout: 'Gemini is taking longer than expected. Your conversation is unchanged; try again or write a reply manually.',
    manualReply: 'You can still write and send a reply manually.', draftAdded: 'Draft added. Review it before sending.', replySaved: 'Reply saved', requestAdded: 'Request added to inbox',
    backendUnavailable: 'Backend unavailable. Run python server.py.', serverError: 'The request could not be completed. Please try again.',
    selectPlan: plan => `${plan} selected for the demo trial.`, weekdays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  },
  ar: {
    checkTone: 'تحقق من النبرة', checkingTone: 'جارٍ التحقق من النبرة…', emptyTone: 'اكتب ردًا قبل التحقق من النبرة.',
    useTone: 'استخدم الرد المحسّن', keepTone: 'احتفظ بالأصل', tonePreview: 'صياغة مقترحة · راجعها قبل الإرسال',
    toneHint: 'أرسل المسودة إلى Gemini للتحقق من النبرة', toneError: 'تعذر التحقق من النبرة. لم تتغير المسودة.',
    analyzingSentiment: 'جارٍ التحليل…', sentiment: 'المشاعر',
    sentimentAngry: 'غاضب', sentimentNeutral: 'محايد', sentimentHappy: 'سعيد',
    sentimentError: 'تعذر تحليل المشاعر. حاول مرة أخرى.',
    sentimentTimeout: 'استغرق تحليل المشاعر وقتًا أطول من المتوقع. حاول مرة أخرى.',
    sentimentUnavailable: 'تحليل المشاعر غير متاح حاليًا (تحقق من إعداد GEMINI_API_KEY). لا يزال بإمكانك الرد يدويًا.',
    Professional: 'احترافية', 'Needs Improvement': 'تحتاج إلى تحسين', Unprofessional: 'غير احترافية',
    inbox: 'صندوق الوارد', customers: 'العملاء', plans: 'الخطط والفوترة', workspace: 'مساحة العمل', supportWorkspace: 'مساحة دعم العملاء',
    trialTitle: '✳ خطتك', trialDescription: 'اختر خطة لبدء تجربة تجريبية لمدة 14 يومًا.', viewPlans: 'عرض الخطط ↗', member: 'عضو في مساحة العمل', signOut: 'تسجيل الخروج', signOutTitle: 'تسجيل الخروج', switchLanguage: 'التبديل إلى الإنجليزية', homeLabel: 'الصفحة الرئيسية لديسكورا',
    localBackend: 'خادم تجريبي محلي', backDeskora: '← العودة إلى ديسكورا', mondayQueue: 'الإثنين · قائمة الدعم', greeting: 'صباح الخير',
    inboxDescription: 'إليك آخر مستجدات محادثات العملاء.', newRequest: '＋ طلب جديد',
    openConversations: 'المحادثات المفتوحة', awaitingYou: 'بانتظار ردك', resolvedToday: 'تم حلها اليوم', satisfaction: 'رضا العملاء',
    conversations: 'المحادثات', stayUpdated: 'تابع رسائل العملاء أولًا بأول.', search: 'ابحث في المحادثات…', allChannels: 'كل القنوات', allStatuses: 'كل الحالات',
    open: 'مفتوحة', resolved: 'تم الحل', email: 'البريد الإلكتروني', whatsapp: 'WhatsApp', webForm: 'نموذج الويب', noConversations: 'لم يتم العثور على محادثات.',
    chooseConversation: 'اختر محادثة.', reopen: 'إعادة الفتح', resolve: 'حلّ الطلب', ticketDetails: 'تفاصيل التذكرة', status: 'الحالة', channel: 'القناة', priority: 'الأولوية', normal: 'عادية',
    aiTitle: '✦ مساعد الرد بالذكاء الاصطناعي', aiDescription: 'يُستخدم سياق التذكرة لإنشاء مسودة عبر Gemini. راجعها قبل الإرسال؛ لا يرسل الذكاء الاصطناعي أي شيء تلقائيًا.', suggestReply: '✦ اقترح ردًا', drafting: 'جارٍ إعداد المسودة…',
    useDraft: 'أضف المسودة إلى الرد', replyPlaceholder: 'اكتب ردًا…', sendReply: 'إرسال الرد ←',
    customerRequest: 'طلب عميل', requestTitle: 'كيف يمكننا مساعدتك؟', requestDescription: 'سيُحفظ طلبك في صندوق الوارد التجريبي لديسكورا.', customersDescription: 'الأشخاص الذين تواصلوا مع فريقك.', billingDescription: 'اختر الخطة الأنسب لفريقك.', subscriptionDescription: 'خطتك المختارة وتاريخ انتهاء التجربة والوقت المتبقي.', subscriptionExpiredDescription: 'انتهت تجربتك. لم يتم ربط الفوترة المباشرة.', name: 'الاسم', emailLabel: 'البريد الإلكتروني', subject: 'الموضوع', message: 'الرسالة',
    submitRequest: 'إرسال الطلب', closeDialog: 'إغلاق نموذج الطلب', starter: 'المبتدئة', growth: 'النمو', perAgentMonth: '/ لكل عضو / شهريًا',
    starterDescription: 'للفرق الصغيرة التي تريد تنظيم الدعم.', sharedInboxPlan: 'صندوق وارد مشترك', bilingual: 'مساحة عمل بالعربية والإنجليزية', trialSelection: 'تجربة تجريبية لمدة 14 يومًا',
    chooseStarter: 'اختيار المبتدئة', growthDescription: 'للفرق التي تطور عمليات الدعم لديها.', everythingStarter: 'كل مزايا الخطة المبتدئة', moreRoom: 'مساحة أكبر لفريقك', startTrial: 'ابدأ التجربة المجانية',
    demoPlanNote: 'إتمام الطلب تجريبي فقط. لم يتم ربط مزودي الدفع.', tickets: 'التذاكر',
    currentPlan: 'الخطة الحالية', countMonths: 'أشهر', countDays: 'أيام', countHours: 'ساعات', countMinutes: 'دقائق', countSeconds: 'ثوانٍ', activeTrialTitle: '✳ تجربتك لمدة 14 يومًا',
    paymentMethod: 'وسيلة الدفع التجريبية', methodCard: 'بطاقة ائتمان أو خصم', methodVisa: 'Visa', methodPaypal: 'PayPal', billingDemoNotice: 'هذه تجربة توضيحية فقط. لن يتم تحصيل أي مبلغ أو جدولة دفعة، ولا تُجدد التجربة تلقائيًا.', billingInvoiceNote: 'الفواتير: لا توجد فواتير لهذه التجربة التوضيحية.', growthRetentionNote: 'خطة النمو هي أعلى خططنا. احتفظ بها للاستفادة من مزايا المبتدئة ومساحة أكبر لفريقك ورؤية أوضح للمحادثات.',
    activePlanStatus: 'الخطة الحالية', trialEndedStatus: 'انتهت التجربة', currentPlanAction: 'مشترك بالفعل', billingUnavailable: 'الفوترة المباشرة غير متاحة', highestPlan: 'أعلى خطة ✓',
    switchToPlan: plan => `التغيير إلى ${plan}`,
    trialActiveTitle: 'تجربتك لمدة 14 يومًا مفعّلة', trialEnds: 'تنتهي التجربة في', trialStarted: 'بدأت التجربة في', trialExpiredHint: 'انتهت تجربتك التجريبية لمدة 14 يومًا.',
    subscriptionActiveBadge: 'التجربة مفعّلة', subscriptionExpiredBadge: 'انتهت التجربة',
    trialEndedNote: 'انتهت تجربتك التجريبية. ستظل مساحة العمل المحلية متاحة.', changePlan: 'تغيير الخطة', seePlans: 'عرض الخطط', activeSidebarTrial: 'العد التنازلي · الخطط والفوترة', expiredSidebarTrial: 'انتهت تجربتك التجريبية.',
    aiTimeout: 'استغرق Gemini وقتًا أطول من المتوقع. لم تتغير المحادثة؛ حاول مجددًا أو اكتب ردك يدويًا.',
    manualReply: 'يمكنك كتابة الرد وإرساله يدويًا.', draftAdded: 'أُضيفت المسودة. راجعها قبل الإرسال.', replySaved: 'تم حفظ الرد', requestAdded: 'أُضيف الطلب إلى صندوق الوارد',
    backendUnavailable: 'الخادم غير متاح. شغّل python server.py.', serverError: 'تعذر إكمال الطلب. حاول مرة أخرى.',
    selectPlan: plan => `تم اختيار خطة ${plan} للتجربة.`, weekdays: ['الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد']
  }
};

const text = key => words[language][key] ?? words.en[key] ?? key;
function localizeValue(value) {
  if (language !== 'ar') return value;
  const map = { open: text('open'), resolved: text('resolved'), Normal: text('normal'), Email: text('email'), WhatsApp: text('whatsapp'), 'Web form': text('webForm') };
  return map[value] || value;
}
function applyLanguage(next, persist = true) {
  language = next === 'ar' ? 'ar' : 'en';
  if (persist) localStorage.setItem('deskora-language', language);
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.title = language === 'ar' ? 'مساحة عمل ديسكورا' : 'Deskora Workspace';
  document.querySelectorAll('[data-copy]').forEach(element => {
    const value = text(element.dataset.copy);
    if (value !== element.dataset.copy) element.textContent = value;
  });
  document.querySelectorAll('[data-copy-placeholder]').forEach(element => { element.placeholder = text(element.dataset.copyPlaceholder); });
  document.querySelectorAll('[data-copy-aria]').forEach(element => { element.setAttribute('aria-label', text(element.dataset.copyAria)); });
  const languageButton = $('#appLanguageToggle');
  languageButton.textContent = language === 'ar' ? 'English' : 'عربي';
  languageButton.setAttribute('aria-label', text('switchLanguage'));
  $('#appThemeToggle').setAttribute('aria-label', language === 'ar' ? 'تبديل الوضع الفاتح والداكن' : 'Toggle color theme');
  $('#signOutButton').setAttribute('aria-label', text('signOut'));
  $('#signOutButton').title = text('signOutTitle');
  $('#appTitle').textContent = viewTitle(activeView());
  updateGreeting();
  renderSubscription();
  render();
  window.dispatchEvent(new CustomEvent('deskora:languagechange', { detail: { language } }));
}
$('#appLanguageToggle').addEventListener('click', () => applyLanguage(language === 'en' ? 'ar' : 'en'));
window.addEventListener('storage', event => {
  if (event.key === 'deskora-language') applyLanguage(event.newValue || 'en', false);
});

async function api(path, options = {}) {
  const response = await fetch('/api' + path, { headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || text('serverError'));
    error.status = response.status;
    throw error;
  }
  return data;
}
function translateError(error) {
  if (language !== 'ar') return error?.message || text('serverError');
  const message = error?.message || '';
  const known = [
    [/Please sign in/i, 'serverError'], [/Invalid JSON body/i, 'serverError'], [/Enter your name, company/i, 'serverError'],
    [/account already exists/i, 'serverError'], [/Email or password is incorrect/i, 'serverError'],
    [/Enter a valid name, email, subject, message, and channel/i, 'serverError'], [/Invalid ticket id/i, 'serverError'],
    [/Reply cannot be empty/i, 'serverError'], [/Ticket not found/i, 'serverError'], [/Choose a valid plan/i, 'serverError'],
    [/Status must be open or resolved/i, 'serverError'], [/Server error/i, 'serverError']
  ];
  const item = known.find(([pattern]) => pattern.test(message));
  return item ? text(item[1]) : text('serverError');
}
function toast(message) { const element = $('#toast'); element.textContent = message; element.classList.add('show'); setTimeout(() => element.classList.remove('show'), 2600); }
function activeView() { return document.querySelector('.app-view:not([hidden])')?.id.replace('app', '').toLowerCase() || 'inbox'; }
function viewTitle(key) { return text(key === 'billing' ? 'plans' : key); }
function updateGreeting() {
  const heading = $('#inboxTitle');
  if (heading) heading.innerHTML = `${esc(text('greeting'))}, ${esc(agentName)} <em>✳</em>`;
}

function renderPlanCards() {
  const expired = subscription?.status === 'expired';
  document.querySelectorAll('#appBilling .plan-action').forEach(button => {
    const plan = button.dataset.plan;
    const card = button.closest('.plan-card');
    if (!card) return;
    let status = card.querySelector('.plan-status');
    if (!status) {
      status = document.createElement('span');
      status.className = 'plan-status';
      status.hidden = true;
      card.querySelector('.plan-label')?.insertAdjacentElement('afterend', status);
    }
    const selected = subscription?.plan === plan;
    const active = selected && subscription?.status === 'trialing';
    card.classList.toggle('is-current-plan', active);
    card.classList.toggle('is-expired-plan', selected && expired);
    status.hidden = !selected;
    status.textContent = selected ? text(active ? 'activePlanStatus' : 'trialEndedStatus') : '';
    button.disabled = Boolean(expired || active);
    button.classList.toggle('current-plan-action', active);
    button.setAttribute('aria-pressed', String(selected));
    if (expired) button.textContent = text('billingUnavailable');
    else if (active) button.textContent = text('currentPlanAction');
    else if (subscription) button.textContent = words[language].switchToPlan(plan === 'Growth' ? text('growth') : text('starter'));
    else button.textContent = text(plan === 'Growth' ? 'startTrial' : 'chooseStarter');
  });
}

function renderSubscription() {
  const panel = $('#subscriptionPanel');
  if (!panel) return;
  const planOptions = $('#appBilling .billing-plans');
  const planNote = $('#appBilling > .fine-print');
  const countdown = $('#trialCountdown');
  const billingDescription = $('#appBilling .app-heading [data-copy="billingDescription"]');
  clearInterval(trialCountdownTimer);
  trialCountdownTimer = null;
  panel.setAttribute('aria-live', 'off');
  countdown.setAttribute('role', 'timer');
  countdown.setAttribute('aria-live', 'off');
  countdown.setAttribute('aria-label', language === 'ar' ? 'الوقت المتبقي في التجربة' : 'Time remaining in trial');
  if (!subscription) {
    panel.hidden = true;
    planOptions.hidden = false;
    planNote.hidden = false;
    billingDescription.textContent = text('billingDescription');
    $('#sidebarTrialTitle').textContent = text('trialTitle');
    $('#sidebarTrialDescription').textContent = text('trialDescription');
    $('#sidebarTrialClock').hidden = true;
    renderPlanCards();
    return;
  }
  panel.hidden = false;
  planOptions.hidden = true;
  planNote.hidden = true;
  const planName = subscription.plan === 'Growth' ? text('growth') : text('starter');
  $('#subscriptionPlanName').textContent = planName;
  const summary = $('.subscription-summary');
  let stateBadge = $('#subscriptionStateBadge');
  if (!stateBadge) {
    stateBadge = document.createElement('span');
    stateBadge.id = 'subscriptionStateBadge';
    stateBadge.className = 'subscription-state';
    stateBadge.setAttribute('role', 'status');
    summary.querySelector('.subscription-current-label').insertAdjacentElement('afterend', stateBadge);
  }
  let planDetails = $('#subscriptionPlanDetails');
  if (!planDetails) {
    planDetails = document.createElement('p');
    planDetails.id = 'subscriptionPlanDetails';
    planDetails.className = 'subscription-plan-details';
    $('#subscriptionPlanName').insertAdjacentElement('afterend', planDetails);
  }
  const price = subscription.plan === 'Growth' ? '$39' : '$19';
  const description = text(subscription.plan === 'Growth' ? 'growthDescription' : 'starterDescription');
  planDetails.textContent = `${price} ${text('perAgentMonth')} · ${description}`;
  const endsAt = Date.parse(subscription.ends_at);
  const active = subscription.status === 'trialing' && Number.isFinite(endsAt) && endsAt > Date.now();
  subscription.status = active ? 'trialing' : 'expired';
  billingDescription.textContent = active ? text('subscriptionDescription') : text('subscriptionExpiredDescription');
  stateBadge.textContent = text(active ? 'subscriptionActiveBadge' : 'subscriptionExpiredBadge');
  stateBadge.classList.toggle('is-expired', !active);
  const paymentMethodKey = ({ card: 'methodCard', visa: 'methodVisa', paypal: 'methodPaypal' })[subscription.payment_method];
  $('#subscriptionMethod').textContent = paymentMethodKey ? `${text('paymentMethod')}: ${text(paymentMethodKey)}` : text('paymentMethod');
  $('#growthRetentionNote').hidden = subscription.plan !== 'Growth' || !active;
  renderPlanCards();
  const formatter = new Intl.DateTimeFormat(language === 'ar' ? 'ar' : 'en', { dateStyle: 'medium', timeStyle: 'short' });
  const startedAt = Date.parse(subscription.started_at);
  const dateDetails = [];
  if (Number.isFinite(startedAt)) dateDetails.push(`${text('trialStarted')}: ${formatter.format(new Date(startedAt))}`);
  dateDetails.push(`${text('trialEnds')}: ${formatter.format(new Date(endsAt))}`);
  $('#subscriptionHint').textContent = dateDetails.join(' · ');
  $('#trialEndedNote').hidden = active;
  countdown.hidden = !active;
  const managePlanLink = $('#managePlanLink');
  const highestPlan = subscription.plan === 'Growth';
  managePlanLink.hidden = !active;
  managePlanLink.classList.toggle('plan-at-maximum', highestPlan);
  if (highestPlan) {
    managePlanLink.removeAttribute('href');
    managePlanLink.setAttribute('aria-disabled', 'true');
    managePlanLink.tabIndex = -1;
    managePlanLink.textContent = text('highestPlan');
  } else {
    managePlanLink.href = '/payment.html?plan=Growth';
    managePlanLink.removeAttribute('aria-disabled');
    managePlanLink.removeAttribute('tabindex');
    managePlanLink.textContent = words[language].switchToPlan(text('growth'));
  }
  $('#sidebarTrialTitle').textContent = active ? text('activeTrialTitle') : text('trialTitle');
  $('#sidebarTrialDescription').textContent = text(active ? 'activeSidebarTrial' : 'expiredSidebarTrial');
  $('#sidebarTrialClock').hidden = !active;
  if (!active) return;
  const updateCountdown = () => {
    const remaining = Math.max(0, Math.floor((endsAt - Date.now()) / 1000));
    const totalDays = Math.floor(remaining / 86400);
    const months = Math.floor(totalDays / 30);
    const days = totalDays % 30;
    const hours = Math.floor((remaining % 86400) / 3600);
    const minutes = Math.floor((remaining % 3600) / 60);
    const seconds = remaining % 60;
    $('#trialMonths').textContent = String(months).padStart(2, '0');
    $('#trialDays').textContent = String(days).padStart(2, '0');
    $('#trialHours').textContent = String(hours).padStart(2, '0');
    $('#trialMinutes').textContent = String(minutes).padStart(2, '0');
    $('#trialSeconds').textContent = String(seconds).padStart(2, '0');
    $('#sidebarTrialClock').textContent = `${months}mo ${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
    if (remaining === 0) {
      subscription.status = 'expired';
      clearInterval(trialCountdownTimer);
      stateBadge.textContent = text('subscriptionExpiredBadge');
      stateBadge.classList.add('is-expired');
      countdown.hidden = true;
      $('#trialEndedNote').hidden = false;
      $('#managePlanLink').hidden = true;
      $('#growthRetentionNote').hidden = true;
      billingDescription.textContent = text('subscriptionExpiredDescription');
      $('#sidebarTrialDescription').textContent = text('expiredSidebarTrial');
      $('#sidebarTrialClock').hidden = true;
      renderPlanCards();
    }
  };
  updateCountdown();
  trialCountdownTimer = setInterval(updateCountdown, 1000);
}

const views = [...document.querySelectorAll('.app-view')];
function switchView(key) {
  const current = document.querySelector('.app-view:not([hidden])');
  const next = $(`#app${key[0].toUpperCase()}${key.slice(1)}`);
  if (!next || current === next) return;
  if (current) {
    current.classList.add('view-leaving');
    current.setAttribute('aria-hidden', 'true');
    setTimeout(() => { current.hidden = true; current.classList.remove('view-leaving'); }, 180);
  }
  next.hidden = false;
  next.setAttribute('aria-hidden', 'false');
  next.classList.add('view-entering');
  requestAnimationFrame(() => requestAnimationFrame(() => next.classList.remove('view-entering')));
  document.querySelectorAll('.side-link').forEach(button => button.classList.toggle('selected', button.dataset.appView === key));
  $('#appTitle').textContent = viewTitle(key);
}
views.forEach(view => view.setAttribute('aria-hidden', String(view.hidden)));
document.querySelectorAll('[data-app-view]').forEach(button => button.addEventListener('click', () => switchView(button.dataset.appView)));

document.querySelectorAll('[data-action="request"]').forEach(button => button.addEventListener('click', () => {
  $('#requestModal').classList.add('open'); $('#requestModal').setAttribute('aria-hidden', 'false'); $('#requestForm input')?.focus();
}));
function closeRequestModal() { $('#requestModal').classList.remove('open'); $('#requestModal').setAttribute('aria-hidden', 'true'); }
$('#closeModal').addEventListener('click', closeRequestModal);
$('#requestModal').addEventListener('click', event => { if (event.target.id === 'requestModal') closeRequestModal(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && $('#requestModal').classList.contains('open')) closeRequestModal(); });

function ticketSentimentKey(ticket) {
  return `${ticket.messages?.length ?? 0}:${ticket.last_sender || ''}:${ticket.last_message || ''}`;
}
function getCachedSentiment(ticket) {
  const entry = sentimentCache.get(ticket.id);
  return entry && entry.key === ticketSentimentKey(ticket) ? entry : null;
}
function getSentimentError(ticket) {
  if (sentimentBlockedError) return sentimentBlockedError;
  const entry = sentimentErrors.get(ticket.id);
  return entry && entry.key === ticketSentimentKey(ticket) ? entry : null;
}
function isSentimentLoading(ticket) {
  return Boolean(sentimentInFlight && sentimentInFlight.ticketId === ticket.id && sentimentInFlight.key === ticketSentimentKey(ticket));
}
function sentimentLabel(sentiment) {
  const map = { angry: 'sentimentAngry', neutral: 'sentimentNeutral', happy: 'sentimentHappy' };
  return map[sentiment] ? text(map[sentiment]) : '';
}
function sentimentBadgeMarkup(sentiment, extraClass = '') {
  const label = sentimentLabel(sentiment);
  if (!label) return '';
  const cls = extraClass ? `sentiment-badge sentiment-${sentiment} ${extraClass}` : `sentiment-badge sentiment-${sentiment}`;
  return `<span class="${cls}">${esc(label)}</span>`;
}
function sentimentLoadingMarkup(extraClass = '') {
  const cls = extraClass ? `sentiment-badge sentiment-loading ${extraClass}` : 'sentiment-badge sentiment-loading';
  return `<span class="${cls}">${esc(text('analyzingSentiment'))}</span>`;
}
function ticketSentimentPillMarkup(ticket, extraClass = '') {
  const cached = getCachedSentiment(ticket);
  if (cached) return sentimentBadgeMarkup(cached.sentiment, extraClass);
  if (isSentimentLoading(ticket)) return sentimentLoadingMarkup(extraClass);
  return '';
}
function sentimentErrorText(err) {
  if (!err) return '';
  if (err.isTimeout) return text('sentimentTimeout');
  if (err.status === 503) return language === 'ar' ? text('sentimentUnavailable') : (err.rawMessage || text('sentimentUnavailable'));
  if (language === 'ar') return text('sentimentError');
  return err.rawMessage || text('sentimentError');
}
function updateTicketSentimentUI(ticket) {
  const meta = document.querySelector(`.ticket-row[data-ticket="${ticket.id}"] .ticket-meta`);
  if (meta) {
    meta.querySelector('.ticket-sentiment')?.remove();
    const pill = ticketSentimentPillMarkup(ticket, 'ticket-sentiment');
    if (pill) meta.insertAdjacentHTML('beforeend', pill);
  }
  if (ticket.id !== selected) return;
  const headerSlot = $('#threadSentimentSlot');
  if (headerSlot) headerSlot.innerHTML = ticketSentimentPillMarkup(ticket);
  const detailsSlot = $('#detailSentimentValue');
  if (detailsSlot) {
    const pill = ticketSentimentPillMarkup(ticket, 'detail-sentiment');
    detailsSlot.innerHTML = pill || '<b>—</b>';
  }
  const panel = $('#sentimentPanel');
  if (panel) {
    const cached = getCachedSentiment(ticket);
    const err = cached ? null : getSentimentError(ticket);
    if (cached) {
      panel.classList.remove('is-error');
      panel.innerHTML = `<p class="sentiment-reason" dir="auto">${esc(cached.reason)}</p>`;
      panel.hidden = false;
    } else if (err) {
      panel.classList.add('is-error');
      panel.innerHTML = `<p class="sentiment-error" dir="auto">${esc(sentimentErrorText(err))}</p>`;
      panel.hidden = false;
    } else {
      panel.classList.remove('is-error');
      panel.innerHTML = '';
      panel.hidden = true;
    }
  }
}
function nextPendingSentimentTicket() {
  const ordered = [];
  const current = visibleTickets.find(ticket => ticket.id === selected);
  if (current) ordered.push(current);
  visibleTickets.forEach(ticket => { if (ticket.id !== selected) ordered.push(ticket); });
  return ordered.find(ticket => !getCachedSentiment(ticket) && !getSentimentError(ticket)) || null;
}
function scheduleSentimentAnalysis() {
  if (sentimentBlockedError) return;
  const next = nextPendingSentimentTicket();
  if (!next) {
    if (sentimentInFlight) sentimentInFlight.controller.abort();
    return;
  }
  const nextKey = ticketSentimentKey(next);
  if (sentimentInFlight && sentimentInFlight.ticketId === next.id && sentimentInFlight.key === nextKey) return;
  if (sentimentInFlight) sentimentInFlight.controller.abort();
  if (sentimentQueueRunning) {
    sentimentQueueToken++;
  }
  runSentimentQueue(++sentimentQueueToken);
}
async function runSentimentQueue(token) {
  sentimentQueueRunning = true;
  try {
    while (token === sentimentQueueToken && !sentimentBlockedError) {
      const ticket = nextPendingSentimentTicket();
      if (!ticket) break;
      const key = ticketSentimentKey(ticket);
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 18000);
      sentimentInFlight = { ticketId: ticket.id, key, controller, token };
      updateTicketSentimentUI(ticket);
      try {
        const result = await api(`/tickets/${ticket.id}/ai-sentiment`, {
          method: 'POST', body: JSON.stringify({}), signal: controller.signal
        });
        const sentiment = typeof result.sentiment === 'string' ? result.sentiment.trim().toLowerCase() : '';
        const reason = typeof result.reason === 'string' ? result.reason.trim() : '';
        if (!['angry', 'neutral', 'happy'].includes(sentiment) || !reason) {
          throw Object.assign(new Error(text('sentimentError')), { status: 502 });
        }
        sentimentErrors.delete(ticket.id);
        sentimentCache.set(ticket.id, { key, sentiment, reason });
      } catch (error) {
        if (error?.name === 'AbortError' && !timedOut) {
          continue;
        }
        if (error?.status === 503) {
          sentimentBlockedError = { status: 503, rawMessage: error.message || '' };
          if (sentimentInFlight?.controller === controller) sentimentInFlight = null;
          const active = visibleTickets.find(item => item.id === selected);
          if (active) updateTicketSentimentUI(active);
          updateTicketSentimentUI(ticket);
          break;
        }
        sentimentErrors.set(ticket.id, {
          key,
          status: error?.status || 0,
          isTimeout: error?.name === 'AbortError' && timedOut,
          rawMessage: error instanceof TypeError ? '' : (error?.message || '')
        });
      } finally {
        clearTimeout(timer);
        if (sentimentInFlight?.controller === controller) sentimentInFlight = null;
        updateTicketSentimentUI(ticket);
      }
    }
  } finally {
    if (token === sentimentQueueToken) sentimentQueueRunning = false;
  }
}
function renderTicketRow(ticket) {
  return `
    <button class="ticket-row ${ticket.id === selected ? 'active' : ''}" data-ticket="${ticket.id}">
      <span class="avatar">${esc(ticket.customer[0]?.toUpperCase())}</span><span><span class="ticket-name">${esc(ticket.customer)}</span>
      <small>${esc(ticket.subject)}</small><p>${esc(ticket.last_message)}</p></span><span class="ticket-meta"><span class="ticket-time">${esc(localizeValue(ticket.channel))}</span>${ticketSentimentPillMarkup(ticket, 'ticket-sentiment')}</span>
    </button>`;
}

function render() {
  const query = $('#searchBox').value.trim().toLowerCase();
  const channel = $('#channelFilter').value;
  const status = $('#statusFilter').value;
  const rows = tickets.filter(ticket => (status === 'all' || ticket.status === status) && (channel === 'all' || ticket.channel === channel) &&
    (!query || `${ticket.customer} ${ticket.subject} ${ticket.email} ${ticket.last_message}`.toLowerCase().includes(query)));
  visibleTickets = rows;
  if (!rows.some(ticket => ticket.id === selected)) selected = rows[0]?.id || null;
  const openCount = tickets.filter(ticket => ticket.status !== 'resolved').length;
  $('#openCount').textContent = openCount;
  $('#metricOpen').textContent = openCount;
  $('#metricWaiting').textContent = tickets.filter(ticket => ticket.status !== 'resolved' && ticket.last_sender === 'customer').length;
  $('#resultCount').textContent = rows.length;
  $('#ticketList').innerHTML = rows.length ? rows.map(renderTicketRow).join('') : `<div class="empty">${esc(text('noConversations'))}</div>`;
  document.querySelectorAll('[data-ticket]').forEach(button => button.addEventListener('click', () => { selected = Number(button.dataset.ticket); render(); }));
  renderDetail();
  renderCustomers();
  scheduleSentimentAnalysis();
}

function bindToneCheck(form, ticketId) {
  const box = form.elements.body;
  const check = form.querySelector('#checkTone');
  const panel = form.querySelector('#tonePanel');
  const status = form.querySelector('#toneResult');
  const preview = form.querySelector('#tonePreview');
  const revision = form.querySelector('#toneRevision');
  let request;
  let original;

  function reset() {
    request?.abort();
    request = null;
    panel.hidden = preview.hidden = true;
    check.disabled = box.disabled;
    check.textContent = text('checkTone');
  }
  box.addEventListener('input', reset);
  form.addEventListener('submit', reset);
  form.querySelector('#keepTone').onclick = () => { reset(); box.focus(); };
  form.querySelector('#useTone').onclick = () => {
    if (box.value === original) box.value = revision.textContent;
    reset();
    box.focus();
  };
  check.onclick = async () => {
    reset();
    original = box.value;
    panel.hidden = false;
    if (!original.trim()) {
      status.textContent = text('emptyTone');
      box.focus();
      return;
    }
    const controller = new AbortController();
    request = controller;
    const timer = setTimeout(() => controller.abort(), 65000);
    check.disabled = true;
    check.textContent = status.textContent = text('checkingTone');
    try {
      const result = await api(`/tickets/${ticketId}/tone-check`, {
        method: 'POST', body: JSON.stringify({ body: original }), signal: controller.signal
      });
      if (request !== controller || !form.isConnected || box.value !== original) return;
      if (!result.tone || !result.explanation) throw new Error(text('toneError'));
      status.textContent = `${text(result.tone)} — ${result.explanation}`;
      revision.textContent = result.improved_reply;
      preview.hidden = !result.improved_reply;
    } catch (error) {
      if (request === controller) status.textContent = error.name === 'AbortError' ? text('aiTimeout')
        : language === 'ar' || error instanceof TypeError ? text('toneError') : translateError(error);
    } finally {
      clearTimeout(timer);
      if (request === controller) {
        request = null;
        check.disabled = false;
        check.textContent = text('checkTone');
      }
    }
  };
}

function renderDetail() {
  const ticket = tickets.find(item => item.id === selected);
  if (!ticket) { $('#ticketDetail').innerHTML = `<div class="empty">${esc(text('chooseConversation'))}</div>`; $('#customerInfo').innerHTML = ''; return; }
  const resolved = ticket.status === 'resolved';
  const displayStatus = localizeValue(ticket.status);
  const cachedSentiment = getCachedSentiment(ticket);
  const sentimentError = cachedSentiment ? null : getSentimentError(ticket);
  const headerPill = ticketSentimentPillMarkup(ticket);
  const detailPill = ticketSentimentPillMarkup(ticket, 'detail-sentiment');
  const panelHidden = !cachedSentiment && !sentimentError;
  const panelContent = cachedSentiment
    ? `<p class="sentiment-reason" dir="auto">${esc(cachedSentiment.reason)}</p>`
    : (sentimentError ? `<p class="sentiment-error" dir="auto">${esc(sentimentErrorText(sentimentError))}</p>` : '');
  $('#ticketDetail').innerHTML = `
    <div class="thread-head"><div><strong>${esc(ticket.subject)}</strong><small>${esc(ticket.customer)} · ${esc(localizeValue(ticket.channel))}</small></div>
      <div class="thread-tools"><span id="threadSentimentSlot">${headerPill}</span><span class="badge honey">${esc(displayStatus)}</span><button id="statusButton">${esc(text(resolved ? 'reopen' : 'resolve'))}</button></div></div>
    <div id="sentimentPanel" class="sentiment-bar${sentimentError ? ' is-error' : ''}" role="status" aria-live="polite" ${panelHidden ? 'hidden' : ''}>${panelContent}</div>
    <div class="thread-stream">${ticket.messages.map(message => `<div class="message ${message.sender === 'agent' ? 'agent' : ''}"><div class="message-meta">${message.sender === 'agent' ? esc(agentName) : esc(ticket.customer)}</div><div class="message-bubble">${esc(message.body)}</div></div>`).join('')}</div>
    <section class="ai-reply"><div class="ai-reply-head"><div><strong>${esc(text('aiTitle'))}</strong><small>${esc(text('aiDescription'))}</small></div><button type="button" id="aiSuggestButton" class="ai-suggest-button" ${resolved ? 'disabled' : ''}>${esc(text('suggestReply'))}</button></div>
      <div id="aiStatus" class="ai-status" role="status" aria-live="polite" hidden></div><div id="aiDraftCard" class="ai-draft-card" hidden><div class="ai-draft-meta"><span id="aiTone"></span><span id="aiLanguage"></span></div><p id="aiDraftText" class="ai-draft-text"></p><p id="aiAgentNote" class="ai-agent-note"></p><button type="button" id="aiUseDraft" class="ai-use-button">${esc(text('useDraft'))}</button></div>
    </section><form id="replyForm" class="reply-form"><textarea name="body" required placeholder="${esc(text('replyPlaceholder'))}" ${resolved ? 'disabled' : ''}></textarea>
      <div class="tone-actions">
        <button type="button" id="checkTone" class="ai-use-button" title="${text('toneHint')}" ${resolved ? 'disabled' : ''}>${text('checkTone')}</button>
        <button class="button amber small" ${resolved ? 'disabled' : ''}>${esc(text('sendReply'))}</button>
      </div>
      <div id="tonePanel" class="ai-draft-card" hidden>
        <p id="toneResult" class="ai-draft-text" role="status" dir="auto"></p>
        <div id="tonePreview" hidden>
          <strong>${text('tonePreview')}</strong>
          <p id="toneRevision" class="ai-draft-text" dir="auto"></p>
          <div class="tone-actions">
            <button type="button" id="useTone" class="ai-suggest-button">${text('useTone')}</button>
            <button type="button" id="keepTone" class="ai-use-button">${text('keepTone')}</button>
          </div>
        </div>
      </div>
    </form>`;
  bindToneCheck($('#replyForm'), ticket.id);
  $('#statusButton').addEventListener('click', async () => {
    try { await api(`/tickets/${ticket.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: resolved ? 'open' : 'resolved' }) }); await refresh(); }
    catch (error) { toast(translateError(error)); }
  });
  $('#aiSuggestButton').addEventListener('click', async () => {
    const button = $('#aiSuggestButton'); const status = $('#aiStatus'); const card = $('#aiDraftCard');
    button.disabled = true; button.textContent = text('drafting'); status.hidden = true; card.hidden = true;
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 33000);
    try {
      const data = await api(`/tickets/${ticket.id}/ai-suggestion`, { method: 'POST', body: JSON.stringify({}), signal: controller.signal });
      const draft = data.suggestion;
      $('#aiDraftText').textContent = draft.suggested_reply;
      $('#aiAgentNote').textContent = draft.agent_note;
      $('#aiTone').textContent = `${language === 'ar' ? 'النبرة' : 'Tone'}: ${draft.tone}`;
      $('#aiLanguage').textContent = `${language === 'ar' ? 'اللغة' : 'Language'}: ${draft.language}`;
      card.hidden = false;
    } catch (error) {
      status.textContent = error.name === 'AbortError' ? text('aiTimeout') : `${translateError(error)} ${text('manualReply')}`;
      status.hidden = false;
    } finally { clearTimeout(timer); button.disabled = resolved; button.textContent = text('suggestReply'); }
  });
  $('#aiUseDraft').addEventListener('click', () => {
    const box = $('#replyForm textarea'); const draft = $('#aiDraftText').textContent;
    box.value = box.value.trim() ? `${box.value.trim()}\n\n${draft}` : draft;
    box.dispatchEvent(new Event('input'));
    box.focus(); toast(text('draftAdded'));
  });
  $('#replyForm').addEventListener('submit', async event => {
    event.preventDefault();
    try { await api(`/tickets/${ticket.id}/replies`, { method: 'POST', body: JSON.stringify({ body: new FormData(event.currentTarget).get('body') }) }); await refresh(); toast(text('replySaved')); }
    catch (error) { toast(translateError(error)); }
  });
  $('#customerInfo').innerHTML = `<div class="customer-top"><span class="customer-initial">${esc(ticket.customer[0]?.toUpperCase())}</span><strong>${esc(ticket.customer)}</strong><small>${esc(ticket.email)}</small></div>
    <div class="customer-section"><h4>${esc(text('ticketDetails'))}</h4><p><span>${esc(text('status'))}</span><b>${esc(displayStatus)}</b></p><p><span>${esc(text('channel'))}</span><b>${esc(localizeValue(ticket.channel))}</b></p><p><span>${esc(text('priority'))}</span><b>${esc(localizeValue(ticket.priority || 'Normal'))}</b></p><p><span>${esc(text('sentiment'))}</span><span id="detailSentimentValue">${detailPill || '<b>—</b>'}</span></p></div>`;
}

function renderCustomers() {
  const uniqueCustomers = new Map();
  tickets.forEach(ticket => { if (!uniqueCustomers.has(ticket.email)) uniqueCustomers.set(ticket.email, ticket); });
  $('#customerTable').innerHTML = `<div class="customer-line header"><span>${esc(text('name'))}</span><span>${esc(text('emailLabel'))}</span><span>${esc(text('channel'))}</span><span>${esc(text('tickets'))}</span></div>` +
    [...uniqueCustomers.values()].map(ticket => `<div class="customer-line"><span>${esc(ticket.customer)}</span><span>${esc(ticket.email)}</span><span>${esc(localizeValue(ticket.channel))}</span><span>${tickets.filter(item => item.email === ticket.email).length}</span></div>`).join('');
}

async function refresh() {
  try { tickets = (await api('/tickets')).tickets; render(); }
  catch { toast(text('backendUnavailable')); }
}
['#searchBox', '#channelFilter', '#statusFilter'].forEach(selector => $(selector).addEventListener(selector === '#searchBox' ? 'input' : 'change', render));
$('#requestForm').addEventListener('submit', async event => {
  event.preventDefault();
  try {
    const result = await api('/tickets', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) });
    tickets.unshift(result.ticket); selected = result.ticket.id; closeRequestModal(); event.currentTarget.reset(); render(); toast(text('requestAdded'));
  } catch (error) { toast(translateError(error)); }
});
document.querySelectorAll('.plan-action').forEach(button => button.addEventListener('click', () => {
  location.href = `/payment.html?plan=${encodeURIComponent(button.dataset.plan)}`;
}));
$('#signOutButton').addEventListener('click', async () => { await fetch('/api/logout', { method: 'POST' }); location.href = '/login.html'; });

applyLanguage(language, false);
fetch('/api/me').then(response => response.json()).then(data => {
  if (!data.user) { location.replace('/login.html?next=%2Fworkspace.html'); return; }
  agentName = data.user.name;
  subscription = data.subscription || null;
  $('#companyName').textContent = data.user.company;
  $('#agentName').textContent = agentName;
  $('.agent-avatar').textContent = agentName.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase();
  updateGreeting();
  renderSubscription();
}).catch(() => {});
if (location.hash === '#request') { $('#requestModal').classList.add('open'); $('#requestModal').setAttribute('aria-hidden', 'false'); }
if (location.hash === '#billing') switchView('billing');
refresh();
