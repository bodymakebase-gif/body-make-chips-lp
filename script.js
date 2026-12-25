const contactFormEndpoint = "https://script.google.com/macros/s/AKfycbzDu1ED8vVhgp9NNOkncjxCqCKv2IT2_gz-ue2XgX9XBywKLyAuv_i6cYdbAk1KOxqitg/exec";


function endpointIsConfigured() {
  try {
    const endpoint = new URL(contactFormEndpoint);
    return endpoint.protocol === "https:" && endpoint.hostname === "script.google.com" && endpoint.pathname.includes("/macros/s/");
  } catch (_error) {
    return false;
  }
}

async function postToAppsScript(payload) {
  if (!endpointIsConfigured()) throw new Error("送信先が設定されていません。");

  await fetch(contactFormEndpoint, {
    method: "POST",
    mode: "no-cors",
    credentials: "omit",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload),
  });
}

// The static HTML and this value are both generated from site.config.json.
// Purchase requests are handled separately; the API also verifies sale availability.
const saleConfigElement = document.querySelector('#sale-config');
if (saleConfigElement) {
  try {
    const saleConfig = JSON.parse(saleConfigElement.textContent);
    document.body.dataset.saleStatus = ['prelaunch', 'live'].includes(saleConfig.saleStatus) ? saleConfig.saleStatus : 'unavailable';
  } catch { document.body.dataset.saleStatus = 'unavailable'; }
}

const menuToggle = document.querySelector('.menu-toggle');
const siteNav = document.querySelector('.site-nav');
function closeMenu({restoreFocus = false} = {}) {
  if (!menuToggle || !siteNav) return;
  const wasOpen = menuToggle.getAttribute('aria-expanded') === 'true';
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', 'メニューを開く');
  siteNav.classList.remove('is-open');
  if (wasOpen && restoreFocus) menuToggle.focus();
}
menuToggle?.addEventListener('click', () => {
  const opening = menuToggle.getAttribute('aria-expanded') !== 'true';
  menuToggle.setAttribute('aria-expanded', String(opening));
  menuToggle.setAttribute('aria-label', opening ? 'メニューを閉じる' : 'メニューを開く');
  siteNav?.classList.toggle('is-open', opening);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeMenu({restoreFocus:true});
});
document.addEventListener('click', event => {
  if (!event.target.closest('.site-header')) closeMenu();
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.site-header')) closeMenu();
});
window.addEventListener('resize', () => { if (window.innerWidth >= 1040) closeMenu(); });

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const mobileStory = window.matchMedia('(max-width:719px)');
const storyVisual = document.querySelector('.story__visual');
const storyBody = document.querySelector('.story__body');
const storyLayout = document.querySelector('.story__inner');
function placeStoryPhoto() {
  if (!storyVisual || !storyBody || !storyLayout) return;
  // One photograph, placed in the text flow on phones and in its desktop column.
  const parent = mobileStory.matches ? storyBody : storyLayout;
  if (storyVisual.parentElement === parent) return;
  if (mobileStory.matches) storyBody.prepend(storyVisual);
  else storyLayout.append(storyVisual);
}
placeStoryPhoto();
mobileStory.addEventListener('change', placeStoryPhoto);
// Without JavaScript (or with reduced motion), copy remains visible. Otherwise
// Desktop reveals at the center; mobile starts as content enters the lower screen.
if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const pending = new Map();
  const mobileMotion = window.matchMedia('(max-width:719px)');
  let centerObserver;
  let motionResizeFrame = 0;
  let skippedFrame = 0;
  document.querySelectorAll('.reveal, [data-mobile-reveal]').forEach(target => {
    // Sliding cards stay readable; animate the mobile rail as one surface.
    if (mobileMotion.matches && target.matches('.lineup-card')) return;
    if (target.hasAttribute('data-mobile-reveal')) {
      if (!mobileMotion.matches) return;
      target.classList.add('reveal');
    }
    const anchor = document.createElement('span');
    anchor.className = 'motion-trigger';
    anchor.setAttribute('aria-hidden', 'true');
    target.append(anchor);
    target.classList.add('motion-pending');
    pending.set(anchor, {
      target,
      animate: () => {
        target.classList.remove('motion-pending');
        target.classList.add('is-animated');
      },
      show: () => target.classList.remove('motion-pending')
    });
  });
  function finish(anchor, animate) {
    const action = pending.get(anchor);
    if (!action) return;
    pending.delete(anchor);
    centerObserver?.unobserve(anchor);
    action[animate ? 'animate' : 'show']();
  }
  function showSkippedContent() {
    skippedFrame = 0;
    // A touch scroll can cross the entire trigger band between observer callbacks.
    // Animate content still visible on mobile; only show fully passed content instantly.
    const edge = window.innerHeight * (mobileMotion.matches ? .88 : .38);
    pending.forEach((action, anchor) => {
      const trigger = anchor.getBoundingClientRect();
      const rect = action.target.getBoundingClientRect();
      if (trigger.top >= edge || rect.right <= 0 || rect.left >= window.innerWidth) return;
      const visible = rect.bottom > 0 && rect.top < window.innerHeight;
      finish(anchor, mobileMotion.matches && visible);
    });
  }
  function scheduleSkippedContent() {
    if (pending.size && !skippedFrame) skippedFrame = requestAnimationFrame(showSkippedContent);
  }
  function observeAtCenter() {
    motionResizeFrame = 0;
    centerObserver?.disconnect();
    if (reducedMotion.matches) return;
    const height = window.innerHeight;
    centerObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        finish(entry.target, true);
      });
    }, {rootMargin: mobileMotion.matches
      ? `0px 0px -${Math.round(height * .12)}px 0px`
      : `-${Math.round(height * .38)}px 0px -${Math.round(height * .43)}px 0px`, threshold:0});
    pending.forEach((_animate, anchor) => centerObserver.observe(anchor));
    showSkippedContent();
  }
  observeAtCenter();
  window.addEventListener('scroll', scheduleSkippedContent, {passive:true});
  document.addEventListener('focusin', event => {
    const target = event.target.closest?.('.motion-pending');
    const anchor = target?.querySelector(':scope > .motion-trigger');
    if (anchor) finish(anchor, false);
  });
  window.addEventListener('resize', () => {
    if (!motionResizeFrame) motionResizeFrame = requestAnimationFrame(observeAtCenter);
  });
  reducedMotion.addEventListener('change', event => {
    if (!event.matches) return;
    centerObserver?.disconnect();
    cancelAnimationFrame(skippedFrame);
    skippedFrame = 0;
    pending.clear();
    document.querySelectorAll('.motion-pending').forEach(target => target.classList.remove('motion-pending'));
    document.querySelectorAll('.motion-ready').forEach(target => target.classList.remove('motion-ready'));
    document.querySelectorAll('.is-animated').forEach(target => target.classList.remove('is-animated'));
  });
}

// On scroll, build up the stacks once. The pouch stays at its actual display size.
function setupNutritionMotion() {
  const features = document.querySelector('#features');
  const fiber = document.querySelector('#fiber');
  const lineup = features?.querySelector('.nutrition-lineup');
  const plot = fiber?.querySelector('.plot');
  if (!lineup || !plot || !Element.prototype.animate) return;

  function play(node, frames, delay, duration, easing = 'cubic-bezier(.17,.79,.3,1)') {
    node.animate(frames, { delay, duration, easing, fill: 'backwards' });
  }

  function dropFood() {
    lineup.querySelectorAll('.actor:not(.packet)').forEach(item => {
      const style = getComputedStyle(item);
      const delay = parseFloat(style.getPropertyValue('--d'));
      const tilt = parseFloat(style.getPropertyValue('--a')) || 0;
      const spear = item.classList.contains('stalk');
      const distance = item.offsetTop + item.offsetHeight * .75;
      const start = spear ? 0 : tilt + (item.classList.contains('middle') ? 10 : -9);
      const rest = 'translateY(0) rotate(' + tilt + 'deg)';
      play(item, [
        { transform: 'translateY(-' + distance + 'px) rotate(' + start + 'deg)', opacity: 0, easing: 'cubic-bezier(.42,0,.82,.58)', offset: 0 },
        { opacity: 1, offset: .27 },
        { transform: rest, opacity: 1, easing: 'ease-out', offset: .69 },
        { transform: 'translateY(-' + (spear ? 3 : 7) + 'px) rotate(' + tilt + 'deg)', easing: 'ease-in', offset: .84 },
        { transform: rest, opacity: 1, offset: 1 }
      ], delay, spear ? 426 : 545, 'linear');
    });
  }

  function revealComparison() {
    const reveal = [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }];
    plot.querySelectorAll('.base').forEach((bar, i) => play(bar, reveal, 70 + i * 190, 740));
    play(plot.querySelector('.boost'), reveal, 945, 850, 'cubic-bezier(.32,.04,.15,1)');
    plot.querySelectorAll('.total').forEach((label, i) => {
      play(label, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }], i ? 1530 : 655, 365);
    });
  }

  const sections = new Map([[lineup, dropFood], [plot, revealComparison]]);
  function stop(target) {
    target.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
  }
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const { target, isIntersecting, intersectionRatio } of entries) {
      if (!isIntersecting || intersectionRatio < .28) continue;
      observer.unobserve(target);
      target.removeAttribute('data-wait-for-scroll');
      if (!reducedMotion.matches) sections.get(target)();
    }
  }, { threshold: .28, rootMargin: '0px 0px -5% 0px' }) : null;
  for (const [target, animate] of sections) {
    const replay = target.closest('section').querySelector('.replay');
    const syncMotion = () => {
      replay.hidden = reducedMotion.matches;
      if (reducedMotion.matches) {
        target.removeAttribute('data-wait-for-scroll');
        stop(target);
      }
    };
    replay.addEventListener('click', () => {
      observer?.unobserve(target);
      target.removeAttribute('data-wait-for-scroll');
      stop(target);
      if (!reducedMotion.matches) animate();
    });
    syncMotion();
    reducedMotion.addEventListener('change', syncMotion);
    if (observer && !reducedMotion.matches) {
      target.setAttribute('data-wait-for-scroll', '');
      observer.observe(target);
    }
  }
}
setupNutritionMotion();

const lineupSlider = document.querySelector('#lineup-slider');
const lineupControls = document.querySelector('.lineup-controls');
const mobileLineup = window.matchMedia('(max-width:719px)');
const lineupCards = [...document.querySelectorAll('#lineup-slider .lineup-card')];
let activeSet = 0;
let lineupFrame = 0;
function syncLineup() {
  lineupFrame = 0;
  if (!lineupSlider || !lineupControls) return;
  lineupControls.hidden = !mobileLineup.matches;
  if (!mobileLineup.matches) {
    lineupSlider.removeAttribute('tabindex');
    return;
  }
  lineupSlider.tabIndex = 0;
  const rail = lineupSlider.getBoundingClientRect();
  const center = rail.left + rail.width / 2;
  activeSet = lineupCards.reduce((nearest, card, index) => {
    const distance = item => Math.abs(item.getBoundingClientRect().left + item.offsetWidth / 2 - center);
    return distance(card) < distance(lineupCards[nearest]) ? index : nearest;
  }, 0);
  const label = lineupControls.querySelector('[data-lineup-current]');
  const value = `${activeSet + 1} / ${lineupCards.length}`;
  if (label.textContent !== value) label.textContent = value;
  lineupControls.querySelector('[data-lineup-step="-1"]').disabled = activeSet === 0;
  lineupControls.querySelector('[data-lineup-step="1"]').disabled = activeSet === lineupCards.length - 1;
}
function selectSet(index, smooth = true) {
  const card = lineupCards[Math.max(0, Math.min(lineupCards.length - 1, index))];
  if (!lineupSlider || !card) return;
  const left = card.getBoundingClientRect().left - lineupSlider.getBoundingClientRect().left
    + lineupSlider.scrollLeft - (lineupSlider.clientWidth - card.offsetWidth) / 2;
  lineupSlider.scrollTo({left, behavior: smooth && !reducedMotion.matches ? 'smooth' : 'instant'});
}
function scheduleLineup() { if (!lineupFrame) lineupFrame = requestAnimationFrame(syncLineup); }
lineupSlider?.addEventListener('scroll', scheduleLineup, {passive:true});
lineupSlider?.addEventListener('keydown', event => {
  if (!mobileLineup.matches || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
  event.preventDefault();
  selectSet(event.key === 'Home' ? 0 : event.key === 'End' ? lineupCards.length - 1 : activeSet + (event.key === 'ArrowRight' ? 1 : -1));
});
lineupControls?.addEventListener('click', event => {
  const button = event.target.closest('[data-lineup-step]');
  if (button) selectSet(activeSet + Number(button.dataset.lineupStep));
});
window.addEventListener('resize', scheduleLineup);
syncLineup();

function resolveAnchor(hash) {
  let id;
  try { id = decodeURIComponent(hash.slice(1)); } catch { return null; }
  if (id === 'nutrition') id = 'nutrition-details';
  const target = document.getElementById(id);
  if (!target) return null;
  if (target.tagName === 'DETAILS') target.open = true;
  for (let parent = target.parentElement; parent; parent = parent.parentElement) {
    if (parent.tagName === 'DETAILS') parent.open = true;
  }
  return target;
}
function scrollToAnchor(hash, {smooth = false, focus = false} = {}) {
  const target = resolveAnchor(hash);
  if (!target) return;
  // The hero and closing CTAs reveal the first card in #lineup, with its section context.
  const focusTarget = target.tagName === 'DETAILS' ? target.querySelector('summary') : target;
  if (focus && focusTarget) {
    if (!focusTarget.matches('a,button,input,summary,[tabindex]')) focusTarget.setAttribute('tabindex', '-1');
    focusTarget.focus({preventScroll:true});
  }
  if (mobileLineup.matches && target.matches('.lineup-card')) {
    selectSet(lineupCards.indexOf(target), false);
    document.querySelector('#lineup').scrollIntoView({behavior:smooth && !reducedMotion.matches ? 'smooth' : 'instant', block:'start'});
  } else {
    target.scrollIntoView({behavior:smooth && !reducedMotion.matches ? 'smooth' : 'instant', block:'start'});
  }
}
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href^="#"]');
  if (!link || link.hash.length < 2 || !resolveAnchor(link.hash)) return;
  event.preventDefault();
  closeMenu();
  if (window.location.hash !== link.hash) history.pushState(null, '', link.hash);
  scrollToAnchor(link.dataset.setTarget ? `#set-${link.dataset.setTarget}` : link.hash, {smooth:true,focus:true});
});
window.addEventListener('hashchange', () => scrollToAnchor(window.location.hash, {focus:true}));
if (window.location.hash) {
  resolveAnchor(window.location.hash);
  requestAnimationFrame(() => scrollToAnchor(window.location.hash));
}

const stickyCta = document.querySelector('.sticky-cta');
const hero = document.querySelector('.hero-v2');
const stickyExclusions = [...document.querySelectorAll('#lineup, #ingredients, #nutrition-comparison-details, #fiber, .image-note, #details, #faq, #final-cta, .site-footer')];
let stickyFrame = 0;
function syncStickyCta() {
  stickyFrame = 0;
  if (!stickyCta || !hero) return;
  const headerHeight = document.querySelector('.site-header')?.getBoundingClientRect().height || 0;
  const keyboardVisible = window.visualViewport && window.visualViewport.height < window.innerHeight * .75;
  const editing = document.activeElement?.matches('input,textarea,select,[contenteditable="true"]');
  const overlap = stickyExclusions.some(section => {
    const rect = section.getBoundingClientRect();
    return rect.top < window.innerHeight && rect.bottom > headerHeight;
  });
  stickyCta.hidden = window.innerWidth >= 720 || hero.getBoundingClientRect().bottom > headerHeight || overlap || Boolean(keyboardVisible || editing);
}
function scheduleStickyCta() { if (!stickyFrame) stickyFrame = requestAnimationFrame(syncStickyCta); }
window.addEventListener('scroll', scheduleStickyCta, {passive:true});
window.addEventListener('resize', scheduleStickyCta);
window.visualViewport?.addEventListener('resize', scheduleStickyCta);
document.addEventListener('focusin', scheduleStickyCta);
document.addEventListener('focusout', scheduleStickyCta);
document.addEventListener('toggle', scheduleStickyCta, true);
syncStickyCta();

const contactForm = document.querySelector("#contact-form");
if (contactForm) {
  const allowedContactTypes = [
    "商品について",
    "クラウドファンディングについて",
    "注文・配送について",
    "定期便について",
    "特定商取引法に基づく開示請求",
    "その他",
  ];
  const submitButton = contactForm.querySelector("#contact-submit");
  const submitLabel = submitButton?.querySelector("[data-submit-label]");
  const status = contactForm.querySelector("#contact-status");
  const messageControl = contactForm.elements.message;
  const messageCount = contactForm.querySelector("#contact-message-count");
  let submitting = false;

  if (submitButton) submitButton.disabled = false;

  function updateMessageCount() {
    if (messageControl && messageCount) messageCount.textContent = `${messageControl.value.length} / 2000文字`;
  }

  function setStatus(message, state = "") {
    if (!status) return;
    status.textContent = message;
    status.classList.toggle("form-status--success", state === "success");
    status.classList.toggle("form-status--error", state === "error");
  }

  function setFieldError(fieldName, message) {
    const field = contactForm.querySelector(`[data-field="${fieldName}"]`);
    if (!field) return;
    const control = field.querySelector("input, select, textarea");
    const error = field.querySelector(".form-error");
    field.classList.toggle("is-invalid", Boolean(message));
    if (message) control?.setAttribute("aria-invalid", "true");
    else control?.removeAttribute("aria-invalid");
    if (error) error.textContent = message;
  }

  function clearErrors() {
    contactForm.querySelectorAll("[data-field]").forEach((field) => {
      field.classList.remove("is-invalid");
      field.querySelector("input, select, textarea")?.removeAttribute("aria-invalid");
      const error = field.querySelector(".form-error");
      if (error) error.textContent = "";
    });
  }

  function validate() {
    clearErrors();
    const contactType = String(contactForm.elements.contactType?.value || "").trim();
    const name = String(contactForm.elements.name?.value || "").trim();
    const email = String(contactForm.elements.email?.value || "").trim();
    const orderNumber = String(contactForm.elements.orderNumber?.value || "").trim();
    const message = String(contactForm.elements.message?.value || "").trim();
    const consent = Boolean(contactForm.elements.consent?.checked);
    const errors = [];

    if (!allowedContactTypes.includes(contactType)) errors.push(["contactType", "お問い合わせ種別を選択してください。"]);
    if (!name) errors.push(["name", "お名前を入力してください。"]);
    else if (name.length > 100) errors.push(["name", "お名前は100文字以内で入力してください。"]);
    if (!email) errors.push(["email", "メールアドレスを入力してください。"]);
    else if (email.length > 254 || !contactForm.elements.email.validity.valid) errors.push(["email", "有効なメールアドレスを入力してください。"]);
    if (orderNumber.length > 100) errors.push(["orderNumber", "注文番号・支援番号は100文字以内で入力してください。"]);
    if (!message) errors.push(["message", "お問い合わせ内容を入力してください。"]);
    else if (message.length > 2000) errors.push(["message", "お問い合わせ内容は2000文字以内で入力してください。"]);
    if (!consent) errors.push(["consent", "個人情報の取り扱いへの同意が必要です。"]);
    errors.forEach(([field, error]) => setFieldError(field, error));

    if (errors.length) {
      contactForm.querySelector(".is-invalid input, .is-invalid select, .is-invalid textarea")?.focus();
      setStatus("入力内容を確認してください。", "error");
      return null;
    }

    return { contactType, name, email, orderNumber, message, website: "", submittedAt: new Date().toISOString(), pageUrl: window.location.href.slice(0, 2000), userAgent: navigator.userAgent.slice(0, 1000) };
  }

  messageControl?.addEventListener("input", updateMessageCount);
  contactForm.addEventListener("input", (event) => {
    const field = event.target.closest?.("[data-field]");
    if (field?.dataset.field) setFieldError(field.dataset.field, "");
    setStatus("");
  });

  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (String(contactForm.elements.website?.value || "").trim()) {
      contactForm.reset();
      clearErrors();
      updateMessageCount();
      setStatus("送信できませんでした。時間をおいて再度お試しください。", "error");
      return;
    }

    const payload = validate();
    if (!payload) return;
    submitting = true;
    if (submitButton) submitButton.disabled = true;
    if (submitLabel) submitLabel.textContent = "送信しています…";

    try {
      await postToAppsScript(payload);
      contactForm.reset();
      clearErrors();
      updateMessageCount();
      setStatus("お問い合わせを受け付けました。\n内容を確認のうえ、返信まで今しばらくお待ちください。", "success");
    } catch (error) {
      console.error("お問い合わせの送信に失敗しました。", error);
      setStatus("送信できませんでした。通信環境を確認のうえ、再度お試しください。", "error");
    } finally {
      submitting = false;
      if (submitButton) submitButton.disabled = false;
      if (submitLabel) submitLabel.textContent = "送信する";
    }
  });

  updateMessageCount();
}
