// Supabase returns signup confirmations to the configured Site URL.
// Clear the fragment immediately. Deskora establishes its own session on sign-in.
const callback = new URLSearchParams(location.hash.slice(1));
if (callback.get('type') === 'signup' || callback.has('error_code')) {
  const confirmed = callback.get('type') === 'signup' && callback.has('access_token');
  history.replaceState(null, '', location.pathname);
  location.replace('/login.html?confirmation=' + (confirmed ? 'complete' : 'failed'));
}

const $ = selector => document.querySelector(selector);
let lang = localStorage.getItem('deskora-language') || 'en';

const copy = {
  en: {
    announcement: 'A clearer way to care for your customers', features: 'Features', channels: 'Channels', plans: 'Plans',
    openWorkspace: 'Open workspace', signIn: 'Sign in', languageButton: 'عربي', languageLabel: 'Switch to Arabic', homeLabel: 'Deskora home', menuLabel: 'Open navigation',
    eyebrow: 'SUPPORT, IN ONE PLACE', heroLine1: 'Every conversation.', heroLine2: 'One clear view.',
    heroCopy: 'Deskora brings WhatsApp, email, and customer requests together so your team can focus on helping people.',
    tryWorkspace: 'Explore the workspace', submitRequest: 'Submit a request', featureEyebrow: 'A BETTER SUPPORT DAY',
    featureTitle: 'Make every reply<br><em>feel more human.</em>', f1title: 'One shared inbox',
    f1copy: 'Bring customer requests into a clear, organized workspace for your support team.',
    f2title: 'A clear next step', f2copy: 'Keep conversations visible, reply with context, and mark requests resolved when they’re done.',
    f3title: 'Works for your team', f3copy: 'Switch between Arabic and English and keep company conversations in their workspace.',
    channelEyebrow: 'MEET CUSTOMERS WHERE THEY ARE', channelTitle: 'Email, WhatsApp<br>and <em>web requests.</em>',
    channelCopy: 'Deskora brings the channels your customers use into one shared view. This demo uses sample messages and a local backend; connecting real channels requires provider setup.',
    seeInbox: 'See the shared inbox', plansEyebrow: 'PLANS THAT GROW WITH YOU',
    plansTitle: 'Find your team’s<br><em>right fit.</em>', starter: 'STARTER', perAgentMonth: '/ agent / month',
    starterDescription: 'For small teams getting support organized.', sharedInboxPlan: 'Shared inbox experience',
    bilingualWorkspace: 'Arabic and English workspace', trialSelection: '14-day trial selection', chooseStarter: 'Choose Starter',
    growthPopular: 'GROWTH · POPULAR', growthDescription: 'For teams building a stronger support operation.',
    everythingStarter: 'Everything in Starter', moreRoom: 'More room for your team', startTrial: 'Start free trial ↗',
    demoPlanNote: 'Demo plan selection only. No payment is collected.', faqEyebrow: 'GOOD TO KNOW',
    faqTitle: 'Frequently asked<br><em>questions.</em>', faqChannelsQ: 'Are email and WhatsApp connected?',
    faqChannelsA: 'Not in this demo. Channel labels and sample conversations are available; live provider connections require separate setup.',
    faqRequestQ: 'Can customers submit a request?', faqRequestA: 'Yes. The request form saves the ticket and message to the local SQLite database.',
    faqArabicQ: 'Does Deskora support Arabic?', faqArabicA: 'Yes. The interface can switch to Arabic and a right-to-left layout.',
    footerTagline: 'Customer support, brought together.', copyright: '© Deskora · Demo workspace',
    insights: 'DESKORA INSIGHTS', last30: 'LAST 30 DAYS  ⌄', resolutionRate: 'RESOLUTION RATE', vsLastMonth: 'vs last month',
    conversationVolume: 'Conversation volume', happyCustomers: 'HAPPY CUSTOMERS', averageResponse: 'average response',
    activityUp: 'Team activity is up', sharedInbox: 'SHARED INBOX', teamQueueToday: 'TEAM QUEUE · TODAY', teamOnline: 'TEAM ONLINE', analyticsLabel: 'Deskora analytics preview',
    openConversations: 'OPEN CONVERSATIONS', awaitingReplyCount: 'awaiting a reply', teamCapacity: 'TEAM CAPACITY', waiting: 'Waiting',
    open: 'Open', deliveryDamaged: 'Delivery arrived damaged', invoiceQuestion: 'Question about my invoice',
    updateAddress: 'Update delivery address', inboxInSync: 'Inbox in sync', awaitingReply: 'AWAITING REPLY', teamOnline: 'TEAM ONLINE',
    channelPerformance: 'CHANNEL PERFORMANCE', inboundConversations: 'INBOUND CONVERSATIONS', averageFirstResponse: 'AVG. FIRST RESPONSE',
    faster: 'faster', email: 'Email', whatsapp: 'WhatsApp', web: 'Web requests', timeUnit: 'min', weekdays: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
    showOverview: 'Show performance overview', showWorkload: 'Show shared inbox workload', showChannels: 'Show channel performance',
    chooseAnalytics: 'Choose analytics preview', builtForSupport: 'BUILT FOR HUMAN SUPPORT', footerChannels: 'EMAIL · WHATSAPP · WEB REQUESTS',
    selectedPlan: plan => `${plan} selected for the demo trial.`, backendError: 'Please start the Deskora backend with python server.py.'
  },
  ar: {
    announcement: 'طريقة أوضح للعناية بعملائك', features: 'المزايا', channels: 'القنوات', plans: 'الخطط',
    openWorkspace: 'افتح مساحة العمل', signIn: 'تسجيل الدخول', languageButton: 'English', languageLabel: 'التبديل إلى الإنجليزية', homeLabel: 'الصفحة الرئيسية لديسكورا', menuLabel: 'فتح قائمة التنقل',
    eyebrow: 'دعم العملاء في مكان واحد', heroLine1: 'كل المحادثات.', heroLine2: 'رؤية أوضح.',
    heroCopy: 'يجمع ديسكورا محادثات واتساب والبريد الإلكتروني وطلبات العملاء في مكان واحد، ليتمكن فريقك من التركيز على مساعدتهم.',
    tryWorkspace: 'استكشف مساحة العمل', submitRequest: 'أرسل طلبًا', featureEyebrow: 'يوم دعم أفضل',
    featureTitle: 'اجعل كل رد<br><em>أكثر إنسانية.</em>', f1title: 'صندوق وارد مشترك',
    f1copy: 'اجمع طلبات العملاء في مساحة واضحة ومنظمة لفريق الدعم.', f2title: 'خطوة تالية واضحة',
    f2copy: 'تابع المحادثات، ورد مع السياق المناسب، وحدد الطلبات التي تم حلها.',
    f3title: 'مصمم لفريقك', f3copy: 'استخدم مساحة عمل شركتك بالعربية أو الإنجليزية.',
    channelEyebrow: 'تواصل مع العملاء عبر قنواتهم', channelTitle: 'البريد وواتساب<br>و<em>طلبات الويب.</em>',
    channelCopy: 'يجمع ديسكورا القنوات التي يستخدمها عملاؤك في عرض مشترك. يستخدم هذا العرض التجريبي رسائل نموذجية وخادمًا محليًا؛ ويتطلب ربط القنوات الفعلية إعداد مزود الخدمة.',
    seeInbox: 'عرض صندوق الوارد المشترك', plansEyebrow: 'خطط تنمو معك',
    plansTitle: 'اختر الخطة<br><em>الأنسب لفريقك.</em>', starter: 'المبتدئة', perAgentMonth: '/ لكل عضو / شهريًا',
    starterDescription: 'للفرق الصغيرة التي تريد تنظيم الدعم.', sharedInboxPlan: 'صندوق وارد مشترك',
    bilingualWorkspace: 'مساحة عمل بالعربية والإنجليزية', trialSelection: 'تجربة لمدة 14 يومًا', chooseStarter: 'اختر المبتدئة',
    growthPopular: 'النمو · الأكثر شيوعًا', growthDescription: 'للفرق التي تطور عمليات الدعم لديها.',
    everythingStarter: 'كل مزايا الخطة المبتدئة', moreRoom: 'مساحة أكبر لفريقك', startTrial: 'ابدأ التجربة المجانية ↗',
    demoPlanNote: 'اختيار الخطة للعرض التجريبي فقط. لا يتم تحصيل أي مبلغ.', faqEyebrow: 'معلومات تهمك',
    faqTitle: 'إجابات عن<br><em>الأسئلة الشائعة.</em>', faqChannelsQ: 'هل البريد الإلكتروني وواتساب متصلان؟',
    faqChannelsA: 'ليس في هذا العرض التجريبي. تتوفر تسميات القنوات ومحادثات نموذجية؛ ويتطلب الربط الفعلي إعدادًا منفصلًا مع مزود الخدمة.',
    faqRequestQ: 'هل يمكن للعملاء إرسال طلب؟', faqRequestA: 'نعم. يحفظ نموذج الطلب التذكرة والرسالة في قاعدة بيانات SQLite المحلية.',
    faqArabicQ: 'هل يدعم ديسكورا اللغة العربية؟', faqArabicA: 'نعم. يمكن عرض الواجهة بالعربية مع تخطيط من اليمين إلى اليسار.',
    footerTagline: 'دعم العملاء، في مكان واحد.', copyright: '© ديسكورا · مساحة تجريبية',
    insights: 'رؤى ديسكورا', last30: 'آخر 30 يومًا  ⌄', resolutionRate: 'معدل الحل', vsLastMonth: 'مقارنة بالشهر الماضي',
    conversationVolume: 'حجم المحادثات', happyCustomers: 'عملاء راضون', averageResponse: 'متوسط زمن الرد',
    activityUp: 'نشاط الفريق في ارتفاع', sharedInbox: 'صندوق الوارد المشترك', teamQueueToday: 'قائمة الفريق · اليوم', analyticsLabel: 'معاينة تحليلات ديسكورا',
    openConversations: 'محادثات مفتوحة', awaitingReplyCount: 'بانتظار الرد', teamCapacity: 'سعة الفريق', waiting: 'بانتظار الرد',
    open: 'مفتوحة', deliveryDamaged: 'وصل الطلب تالفًا', invoiceQuestion: 'استفسار عن الفاتورة',
    updateAddress: 'تعديل عنوان التوصيل', inboxInSync: 'صندوق الوارد متزامن', awaitingReply: 'بانتظار الرد', teamOnline: 'الفريق متصل',
    channelPerformance: 'أداء القنوات', inboundConversations: 'المحادثات الواردة', averageFirstResponse: 'متوسط أول رد',
    faster: 'أسرع', email: 'البريد الإلكتروني', whatsapp: 'WhatsApp', web: 'طلبات الويب', timeUnit: 'دقيقة', weekdays: ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع'],
    showOverview: 'عرض ملخص الأداء', showWorkload: 'عرض ضغط صندوق الوارد', showChannels: 'عرض أداء القنوات',
    chooseAnalytics: 'اختيار لوحة التحليلات', builtForSupport: 'مصمم لدعم إنساني', footerChannels: 'البريد الإلكتروني · واتساب · طلبات الويب',
    selectedPlan: plan => `تم اختيار خطة ${plan} للتجربة.`, backendError: 'شغّل خادم ديسكورا باستخدام python server.py.'
  }
};

function setLanguage(value, persist = true) {
  lang = value === 'ar' ? 'ar' : 'en';
  if (persist) localStorage.setItem('deskora-language', lang);
  const text = copy[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = lang === 'ar' ? 'ديسكورا — دعم العملاء في مكان واحد' : 'Deskora — Support, in one place';
  document.querySelectorAll('[data-copy]').forEach(element => {
    const value = text[element.dataset.copy];
    if (typeof value === 'string') element.textContent = value;
  });
  document.querySelectorAll('[data-copy-html]').forEach(element => {
    const value = text[element.dataset.copyHtml];
    if (typeof value === 'string') element.innerHTML = value;
  });
  const languageButton = $('#languageToggle');
  languageButton.textContent = text.languageButton;
  languageButton.setAttribute('aria-label', text.languageLabel);
  $('#menuToggle').setAttribute('aria-label', text.menuLabel);
  $('.hero-analytics-rotator').setAttribute('aria-label', text.analyticsLabel);
  $('#siteNav').querySelector('a[href="/login.html"]').textContent = text.signIn;
  $('#siteNav').setAttribute('aria-label', lang === 'ar' ? 'التنقل الرئيسي' : 'Main navigation');
  document.querySelectorAll('[data-analytics-copy]').forEach(element => {
    const value = text[element.dataset.analyticsCopy];
    if (typeof value !== 'string') return;
    if (element.matches('.analytics-top span,.analytics-foot span,.tag-live')) {
      const node = [...element.childNodes].find(child => child.nodeType === Node.TEXT_NODE);
      if (node) node.textContent = ` ${value}`;
    } else if (element.matches('.analytics-stat em')) {
      const node = [...element.childNodes].find(child => child.nodeType === Node.TEXT_NODE);
      if (node) node.textContent = `↗ 12.6% ${value} `;
    } else element.textContent = value;
  });
  document.querySelectorAll('[data-copy-aria]').forEach(element => {
    const value = text[element.dataset.copyAria];
    if (typeof value === 'string') element.setAttribute('aria-label', value);
  });
  document.querySelectorAll('.chart-days span').forEach((element, index) => { element.textContent = text.weekdays[index] || ''; });
  document.querySelectorAll('.analytics-controls button').forEach((button, index) => {
    button.setAttribute('aria-label', [text.showOverview, text.showWorkload, text.showChannels][index]);
  });
  $('.analytics-controls').setAttribute('aria-label', text.chooseAnalytics);
  window.dispatchEvent(new CustomEvent('deskora:languagechange', { detail: { language: lang } }));
}

$('#languageToggle').addEventListener('click', () => setLanguage(lang === 'en' ? 'ar' : 'en'));
window.addEventListener('storage', event => { if (event.key === 'deskora-language') setLanguage(event.newValue || 'en', false); });
function setTheme(value) { document.documentElement.dataset.theme = value; localStorage.setItem('deskora-theme', value); }
$('#themeToggle').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
const storedTheme = localStorage.getItem('deskora-theme');
setTheme(storedTheme || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light'));
$('#menuToggle').addEventListener('click', () => $('.site-header').classList.toggle('nav-open'));
document.querySelectorAll('#siteNav a').forEach(anchor => anchor.addEventListener('click', () => $('.site-header').classList.remove('nav-open')));
document.querySelectorAll('.plan-action').forEach(button => button.addEventListener('click', async () => {
  try {
    const response = await fetch('/api/trial', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: button.dataset.plan }) });
    const data = await response.json();
    if (response.status === 401) { sessionStorage.setItem('deskora-pending-plan', button.dataset.plan); location.href = '/login.html?mode=signup'; return; }
    if (!response.ok) throw Error(data.error);
    alert(copy[lang].selectedPlan(button.dataset.plan));
  } catch { alert(copy[lang].backendError); }
}));

const analyticsRotator = $('.hero-analytics-rotator');
if (analyticsRotator) {
  const scenes = [...analyticsRotator.querySelectorAll('[data-analytics-scene]')];
  const controls = [...analyticsRotator.querySelectorAll('[data-analytics-control]')];
  let currentScene = 0;
  let rotationTimer;
  function showAnalyticsScene(index) {
    currentScene = (index + scenes.length) % scenes.length;
    scenes.forEach((scene, i) => { const active = i === currentScene; scene.classList.toggle('is-active', active); scene.setAttribute('aria-hidden', String(!active)); });
    controls.forEach((button, i) => { const active = i === currentScene; button.classList.toggle('is-active', active); button.setAttribute('aria-pressed', String(active)); });
  }
  function stopAnalyticsRotation() { clearInterval(rotationTimer); }
  function startAnalyticsRotation() { stopAnalyticsRotation(); if (scenes.length > 1 && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) rotationTimer = setInterval(() => showAnalyticsScene(currentScene + 1), 6000); }
  controls.forEach(button => button.addEventListener('click', () => { showAnalyticsScene(Number(button.dataset.analyticsControl)); startAnalyticsRotation(); }));
  analyticsRotator.addEventListener('focusin', stopAnalyticsRotation);
  analyticsRotator.addEventListener('focusout', event => { if (!analyticsRotator.contains(event.relatedTarget)) startAnalyticsRotation(); });
  document.addEventListener('visibilitychange', startAnalyticsRotation);
  startAnalyticsRotation();
}

const revealTargets = document.querySelectorAll('#features>.eyebrow,#features>h2,#features .feature-card,#channels .channels-grid>div,#plans>.eyebrow,#plans>h2,#plans .plan-card,#plans>.fine-print,.faq-grid>div');
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.body.classList.add('has-scroll-reveal');
  revealTargets.forEach(element => element.classList.add('scroll-reveal'));
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
  }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
  revealTargets.forEach(element => observer.observe(element));
} else revealTargets.forEach(element => element.classList.add('is-visible'));

setLanguage(lang, false);
