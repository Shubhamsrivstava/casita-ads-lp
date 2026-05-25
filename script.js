(() => {
  'use strict';

  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* -------------------------------------------------------------------
     0. Footer year + skeleton
     ------------------------------------------------------------------- */
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* -------------------------------------------------------------------
     1. Analytics helper — fires dataLayer + gtag if present
        Add data-track="event_name" to any element to emit on click.
     ------------------------------------------------------------------- */
  const track = (eventName, params = {}) => {
    try {
      if (typeof window.dataLayer !== 'undefined') {
        window.dataLayer.push({ event: eventName, ...params });
      }
      if (typeof window.gtag === 'function') {
        window.gtag('event', eventName, params);
      }
      // Console log in dev for visibility
      if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') {
        console.log('[track]', eventName, params);
      }
    } catch (_) { /* never block on analytics */ }
  };

  $$('[data-track]').forEach(el => {
    el.addEventListener('click', () => track(el.dataset.track));
  });

  /* -------------------------------------------------------------------
     2. Lead form — validate, submit (simulated), redirect to thanks
     ------------------------------------------------------------------- */
  const form = $('#leadForm');
  const submitBtn = $('#submitBtn');

  const validators = {
    name: v => v.trim().length >= 2 || 'Please enter your full name.',
    email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || 'Enter a valid email address.',
    phone: v => v.replace(/\D/g, '').length >= 7 || 'Enter your phone (with country code).',
    university: v => v.trim().length > 0 || 'Please choose your university.',
    intake: v => v.trim().length > 0 || 'Please choose your move-in date.',
  };

  const setFieldError = (input, message) => {
    const field = input.closest('.field');
    if (!field) return;
    const errorEl = $('.field__error', field);
    if (message) {
      field.classList.add('has-error');
      if (errorEl) errorEl.textContent = message;
      input.setAttribute('aria-invalid', 'true');
    } else {
      field.classList.remove('has-error');
      if (errorEl) errorEl.textContent = '';
      input.removeAttribute('aria-invalid');
    }
  };

  const validateField = (input) => {
    const name = input.name;
    const v = input.value;
    const rule = validators[name];
    if (!rule) return true;
    const result = rule(v);
    if (result === true) {
      setFieldError(input, null);
      return true;
    } else {
      setFieldError(input, result);
      return false;
    }
  };

  if (form) {
    // Real-time validation on blur (less annoying than oninput)
    $$('input, select', form).forEach(input => {
      if (!input.name || input.classList.contains('hp-field')) return;
      input.addEventListener('blur', () => {
        if (input.value) validateField(input);
      });
      // Clear errors as user types
      input.addEventListener('input', () => {
        if (input.closest('.field')?.classList.contains('has-error')) {
          validateField(input);
        }
      });
    });

    // Track first-interaction (good for funnel analytics)
    let firstInteraction = false;
    form.addEventListener('focusin', () => {
      if (firstInteraction) return;
      firstInteraction = true;
      track('form_start', { form_id: 'leadForm' });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      // Honeypot: if filled, silently bail (it's a bot)
      const hp = form.querySelector('.hp-field');
      if (hp && hp.value.trim().length > 0) {
        // Pretend success to not tip off the bot
        window.location.href = 'thanks.html';
        return;
      }

      // Validate all fields
      let valid = true;
      Object.keys(validators).forEach(name => {
        const input = form.elements[name];
        if (input && !validateField(input)) valid = false;
      });
      const consent = form.elements.consent;
      if (consent && !consent.checked) {
        valid = false;
        consent.closest('.consent')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        consent.focus();
      }

      if (!valid) {
        // Focus first invalid field
        const firstError = form.querySelector('.has-error input, .has-error select');
        if (firstError) {
          firstError.focus();
          firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        track('form_invalid');
        return;
      }

      // Loading state
      submitBtn.classList.add('is-loading');
      submitBtn.setAttribute('aria-busy', 'true');

      // Build payload (in production, POST to your backend / Formspree / HubSpot)
      const payload = Object.fromEntries(new FormData(form).entries());
      track('form_submit', {
        university: payload.university,
        intake: payload.intake,
      });

      try {
        // ====== REPLACE THIS BLOCK with your real endpoint ======
        // const res = await fetch('/api/leads', {
        //   method: 'POST',
        //   headers: { 'Content-Type': 'application/json' },
        //   body: JSON.stringify(payload),
        // });
        // if (!res.ok) throw new Error('submit_failed');
        // ========================================================

        // Simulate network latency for the demo
        await new Promise(resolve => setTimeout(resolve, 850));

        // Conversion event for Google Ads (fires on thanks.html too, but
        // we fire here as well in case the user never arrives)
        track('conversion', { form_id: 'leadForm', value: 1.0, currency: 'GBP' });

        // Stash a marker so thanks.html knows it's a real submission
        try {
          sessionStorage.setItem('casita_lead_submitted', '1');
        } catch (_) { /* private mode */ }

        window.location.href = 'thanks.html';
      } catch (err) {
        submitBtn.classList.remove('is-loading');
        submitBtn.removeAttribute('aria-busy');
        alert('Something went wrong. Please try again or WhatsApp us at +44 20 4577 1234.');
        track('form_error', { message: String(err) });
      }
    });
  }

  /* -------------------------------------------------------------------
     3. Stats counter — count up when scrolled into view
     ------------------------------------------------------------------- */
  const fmt = (n, dec) => dec > 0 ? n.toFixed(dec) : Math.round(n).toLocaleString('en-US');

  const animateCount = (el) => {
    const target = parseFloat(el.dataset.countTo);
    const dec = parseInt(el.dataset.decimals || '0', 10);
    const prefix = el.dataset.prefix || '';
    const suffix = el.dataset.suffix || '';
    if (isNaN(target)) return;
    const duration = 1400;
    const start = performance.now();
    const easeOut = t => 1 - Math.pow(1 - t, 3);
    const tick = (now) => {
      const p = Math.min((now - start) / duration, 1);
      el.textContent = prefix + fmt(target * easeOut(p), dec) + suffix;
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = prefix + fmt(target, dec) + suffix;
    };
    requestAnimationFrame(tick);
  };

  const countEls = $$('[data-count-to]');
  if (countEls.length) {
    if (reduced || !('IntersectionObserver' in window)) {
      countEls.forEach(el => {
        const target = parseFloat(el.dataset.countTo);
        const dec = parseInt(el.dataset.decimals || '0', 10);
        el.textContent = (el.dataset.prefix || '') + fmt(target, dec) + (el.dataset.suffix || '');
      });
    } else {
      const io = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.4 });
      countEls.forEach(el => io.observe(el));
    }
  }

  /* -------------------------------------------------------------------
     4. FAQ — only one open at a time (less cognitive load on paid LP)
     ------------------------------------------------------------------- */
  const faqs = $$('.faq__item');
  faqs.forEach(item => {
    item.addEventListener('toggle', () => {
      if (item.open) {
        faqs.forEach(other => { if (other !== item) other.open = false; });
        track('faq_open', { question: item.querySelector('summary span')?.textContent?.slice(0, 80) });
      }
    });
  });

  /* -------------------------------------------------------------------
     5. Sticky mobile CTA — appears after the user scrolls past the form
     ------------------------------------------------------------------- */
  const mobileCta = $('#mobileCta');
  const formCard = $('.form-card');
  const updateMobileCta = () => {
    if (!mobileCta) return;
    // On desktop the CTA is display:none via CSS, so this is a no-op.
    if (window.innerWidth >= 769) return;
    // Show once user has scrolled past the form (or 600px, whichever first)
    const trigger = formCard ? formCard.getBoundingClientRect().bottom : 600;
    if (trigger < 0 || window.scrollY > 600) {
      mobileCta.classList.add('is-visible');
      mobileCta.setAttribute('aria-hidden', 'false');
    } else {
      mobileCta.classList.remove('is-visible');
      mobileCta.setAttribute('aria-hidden', 'true');
    }
  };
  updateMobileCta();
  window.addEventListener('scroll', updateMobileCta, { passive: true });
  window.addEventListener('resize', updateMobileCta, { passive: true });

  /* -------------------------------------------------------------------
     6. Cookie consent
     ------------------------------------------------------------------- */
  const STORAGE_KEY = 'casita_cookie_choice';
  const cookieBar = $('#cookieBar');
  const showCookieBar = () => { if (cookieBar) cookieBar.hidden = false; };
  const hideCookieBar = () => { if (cookieBar) cookieBar.hidden = true; };

  const onCookieChoice = (choice) => {
    try { localStorage.setItem(STORAGE_KEY, choice); } catch (_) {}
    hideCookieBar();
    track('cookie_consent', { choice });

    // In production, gate analytics / ads pixels behind 'accepted':
    // if (choice === 'accepted') { /* load GA4 / Ads pixels here */ }
  };

  if (cookieBar) {
    let saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch (_) {}
    if (!saved) {
      // Slight delay so it doesn't appear before content paints
      setTimeout(showCookieBar, 1200);
    }
    $('#cookieAccept')?.addEventListener('click', () => onCookieChoice('accepted'));
    $('#cookieReject')?.addEventListener('click', () => onCookieChoice('rejected'));
    $('#openCookieSettings')?.addEventListener('click', (e) => {
      e.preventDefault();
      showCookieBar();
    });
  }

  /* -------------------------------------------------------------------
     7. Smooth-scroll for anchor links (default browser smooth already
        handles this via CSS, but we add tracking here)
     ------------------------------------------------------------------- */
  $$('a[href^="#"]').forEach(a => {
    a.addEventListener('click', (e) => {
      const href = a.getAttribute('href');
      if (!href || href === '#') return;
      const target = document.querySelector(href);
      if (!target) return;
      // Let the browser's smooth scroll handle the motion (we set
      // scroll-behavior: smooth in CSS). Just track the intent.
      track('anchor_click', { to: href });
    });
  });

  /* -------------------------------------------------------------------
     8. PROPERTY CATALOG — render, filter, modal, form integration
     ------------------------------------------------------------------- */

  // The catalog. To extend, just add an object here and it appears in
  // the grid and is filterable + viewable in the modal.
  const properties = [
    {
      id: 'mile-end-quarter',
      name: 'Mile End Quarter',
      area: 'Mile End',
      nearby: [{ uni: 'QMUL', walk: 2 }, { uni: 'UEL', walk: 15 }],
      priceFrom: 215,
      tag: 'Best value',
      image: 'photo-1556909114-f6e7ad7d3136',
      roomTypes: ['Shared flat (4–6 ppl)', 'En-suite cluster'],
      shortAmen: ['Shared flat', 'Bills inc.', 'Gym'],
      amenities: ['All bills included', 'Communal kitchen', 'On-site gym', '24/7 study lounge', 'Bike storage', 'WiFi 500 Mbps'],
      facts: ['Free cancellation up to 14 days', 'Visa-refusal full refund', 'September 2026 move-in ready'],
      description: 'Modern shared flats in the heart of east London, two minutes from QMUL\'s Mile End campus. A favourite for international students looking for community and exceptional value.',
    },
    {
      id: 'stratford-one',
      name: 'Stratford One',
      area: 'Stratford',
      nearby: [{ uni: 'QMUL', walk: 4 }, { uni: 'UEL', walk: 8 }],
      priceFrom: 229,
      tag: 'Best value',
      image: 'photo-1486718448742-163732cd1544',
      roomTypes: ['Shared flat (4 ppl)', 'En-suite cluster'],
      shortAmen: ['Shared flat', 'Bills inc.', 'Laundry'],
      amenities: ['All bills included', 'Olympic Park views', 'Communal lounge', 'Laundry room', 'Bike storage', 'WiFi 500 Mbps'],
      facts: ['Free cancellation up to 14 days', 'Visa-refusal full refund', 'September 2026 move-in ready'],
      description: 'Steps from Westfield Stratford City and the Olympic Park. Best value east-London option for QMUL and UEL students who want fast tube access to central London.',
    },
    {
      id: 'wembley-park-view',
      name: 'Wembley Park View',
      area: 'Wembley',
      nearby: [{ uni: 'UoW', walk: 25 }, { uni: 'QMUL', walk: 35 }],
      priceFrom: 239,
      tag: 'Best value',
      image: 'photo-1513635269975-59663e0ac1ad',
      roomTypes: ['En-suite cluster', 'Studio'],
      shortAmen: ['En-suite', 'Gym', 'Cinema'],
      amenities: ['All bills included', 'On-site gym', 'Cinema room', 'Co-work space', 'Cycle store', 'WiFi 1 Gbps'],
      facts: ['Free cancellation up to 14 days', 'Visa-refusal full refund', 'Move-in any date'],
      description: 'Brand-new tower in the heart of regenerated Wembley Park. Spacious en-suites with great amenities, fast tube into central London on the Jubilee line.',
    },
    {
      id: 'hackney-wick-loft',
      name: 'Hackney Wick Loft',
      area: 'Hackney Wick',
      nearby: [{ uni: 'QMUL', walk: 12 }, { uni: 'UCL', walk: 28 }],
      priceFrom: 259,
      tag: 'New',
      image: 'photo-1505761671935-60b3a7427bad',
      roomTypes: ['Studio', 'En-suite cluster'],
      shortAmen: ['Studio', 'Garden', 'Co-work'],
      amenities: ['All bills included', 'Garden courtyard', 'Co-work space', 'On-site café', 'Bike storage', 'WiFi 1 Gbps'],
      facts: ['Free cancellation up to 14 days', 'Visa-refusal full refund', 'September 2026 move-in ready'],
      description: 'Converted warehouse loft in London\'s creative east, surrounded by indie galleries and canal-side cafés. Loved by Arts and Design students at QMUL.',
    },
    {
      id: 'aldgate-tower',
      name: 'Aldgate Tower',
      area: 'Aldgate',
      nearby: [{ uni: 'QMUL', walk: 9 }, { uni: 'LSE', walk: 15 }, { uni: 'City', walk: 6 }],
      priceFrom: 275,
      tag: null,
      image: 'photo-1497366216548-37526070297c',
      roomTypes: ['En-suite cluster', 'Studio'],
      shortAmen: ['En-suite', 'Rooftop', 'Co-work'],
      amenities: ['All bills included', 'Rooftop terrace', 'Co-work space', '24/7 concierge', 'On-site gym', 'WiFi 1 Gbps'],
      facts: ['Free cancellation up to 14 days', 'Visa-refusal full refund', 'Sponsor letters accepted'],
      description: 'Sky-high city living moments from the Square Mile. Spacious en-suites with floor-to-ceiling windows and a rooftop terrace overlooking the City of London skyline.',
    },
    {
      id: 'the-foundry',
      name: 'The Foundry',
      area: 'Camden',
      nearby: [{ uni: 'UCL', walk: 8 }, { uni: 'SOAS', walk: 12 }],
      priceFrom: 289,
      tag: 'Bills included',
      image: 'photo-1522708323590-d24dbb6b0267',
      roomTypes: ['En-suite cluster', 'Premium en-suite'],
      shortAmen: ['En-suite', 'Study lounge', 'Security'],
      amenities: ['All bills included', 'Premium en-suite', '24/7 study lounge', '24/7 security', 'Cinema room', 'WiFi 1 Gbps'],
      facts: ['Free cancellation up to 14 days', 'Visa-refusal full refund', 'September 2026 move-in ready'],
      description: 'Camden\'s most-loved student residence. Indie markets, live music, canal walks, and an 8-minute walk to UCL. Premium en-suites with hotel-style amenities.',
    },
    {
      id: 'vauxhall-square',
      name: 'Vauxhall Square',
      area: 'Vauxhall',
      nearby: [{ uni: 'KCL', walk: 14 }, { uni: 'Imperial', walk: 20 }, { uni: 'LSE', walk: 18 }],
      priceFrom: 299,
      tag: null,
      image: 'photo-1533929736458-ca588d08c8be',
      roomTypes: ['En-suite cluster', 'Studio'],
      shortAmen: ['En-suite', 'Pool', 'Gym'],
      amenities: ['All bills included', 'Indoor pool', 'On-site gym', 'Cinema room', 'Concierge', 'WiFi 1 Gbps'],
      facts: ['Free cancellation up to 14 days', 'Visa-refusal full refund', 'Sponsor letters accepted'],
      description: 'Riverside residence with resort-style amenities including indoor pool, on-site gym and cinema room. Easy Victoria line connection to KCL, LSE and Imperial.',
    },
    {
      id: 'marylebone-place',
      name: 'Marylebone Place',
      area: 'Marylebone',
      nearby: [{ uni: 'UoW', walk: 9 }, { uni: 'UCL', walk: 18 }],
      priceFrom: 315,
      tag: 'Bills included',
      image: 'photo-1502672260266-1c1ef2d93688',
      roomTypes: ['En-suite cluster', 'Studio'],
      shortAmen: ['En-suite', 'Cinema', 'Study pods'],
      amenities: ['All bills included', 'Cinema room', 'Study pods', 'Library', 'Bike store', 'WiFi 1 Gbps'],
      facts: ['Free cancellation up to 14 days', 'Visa-refusal full refund', 'Move-in any date'],
      description: 'Elegant central-London residence on a quiet Marylebone street. A short walk from Regent\'s Park, Marylebone High Street, and a 9-minute walk to UoW.',
    },
    {
      id: 'holborn-heights',
      name: 'Holborn Heights',
      area: 'Holborn',
      nearby: [{ uni: 'LSE', walk: 4 }, { uni: 'UCL', walk: 12 }, { uni: 'KCL', walk: 10 }],
      priceFrom: 329,
      tag: null,
      image: 'photo-1543832923-44667a44c804',
      roomTypes: ['En-suite cluster', 'Studio'],
      shortAmen: ['En-suite', 'Library', 'Concierge'],
      amenities: ['All bills included', 'On-site library', '24/7 concierge', 'Roof garden', 'Cinema room', 'WiFi 1 Gbps'],
      facts: ['Free cancellation up to 14 days', 'Visa-refusal full refund', 'September 2026 move-in ready'],
      description: 'Zone-1 central living moments from LSE, KCL and Covent Garden. The premium choice for LSE postgrads who want a quiet study environment and easy commute.',
    },
    {
      id: 'kings-cross-house',
      name: 'Kings Cross House',
      area: "King's Cross",
      nearby: [{ uni: 'UCL', walk: 6 }, { uni: 'SOAS', walk: 8 }, { uni: 'City', walk: 14 }],
      priceFrom: 345,
      tag: 'New',
      image: 'photo-1555854877-bab0e564b8d5',
      roomTypes: ['Studio', 'Premium studio'],
      shortAmen: ['Studio', 'WiFi 1 Gb', 'Cinema'],
      amenities: ['All bills included', 'Studio with kitchenette', 'Cinema room', 'Rooftop terrace', 'Concierge', 'WiFi 1 Gbps'],
      facts: ['Free cancellation up to 14 days', 'Visa-refusal full refund', 'Sponsor letters accepted'],
      description: 'Newly opened tower in the buzzing King\'s Cross regeneration zone. Right next to the British Library and Granary Square, six minutes\' walk to UCL.',
    },
    {
      id: 'bloomsbury-residences',
      name: 'Bloomsbury Residences',
      area: 'Bloomsbury',
      nearby: [{ uni: 'UCL', walk: 3 }, { uni: 'SOAS', walk: 5 }, { uni: 'Birkbeck', walk: 4 }],
      priceFrom: 359,
      tag: 'New',
      image: 'photo-1631049307264-da0ec9d70304',
      roomTypes: ['En-suite cluster', 'Studio'],
      shortAmen: ['En-suite', 'Library', 'Café'],
      amenities: ['All bills included', 'Quiet study library', 'On-site café', 'Roof garden', 'Concierge', 'WiFi 1 Gbps'],
      facts: ['Free cancellation up to 14 days', 'Visa-refusal full refund', 'September 2026 move-in ready'],
      description: 'Literally next door to UCL and SOAS, in the leafy garden squares of Bloomsbury. The first-choice residence for UCL, SOAS and Birkbeck students.',
    },
    {
      id: 'south-ken-heights',
      name: 'South Ken Heights',
      area: 'South Kensington',
      nearby: [{ uni: 'Imperial', walk: 7 }, { uni: 'RCA', walk: 9 }],
      priceFrom: 375,
      tag: null,
      image: 'photo-1560448204-e02f11c3d0e2',
      roomTypes: ['Studio', 'Premium studio'],
      shortAmen: ['Studio', 'Bills inc.', 'Lounge'],
      amenities: ['All bills included', 'Studio with kitchenette', 'Resident lounge', 'Co-work space', 'Concierge', 'WiFi 1 Gbps'],
      facts: ['Free cancellation up to 14 days', 'Visa-refusal full refund', 'Sponsor letters accepted'],
      description: 'Elegant residence in London\'s museum quarter. A seven-minute walk to Imperial College, surrounded by the V&A, Natural History Museum and Hyde Park.',
    },
  ];

  // Map tag → modifier class
  const tagClass = (tag) => {
    if (tag === 'Best value') return 'pink';
    if (tag === 'New')        return 'navy';
    return null; // default (white background)
  };

  // Build the inner HTML for one room card
  const renderRoomCard = (p) => {
    const uniList = p.nearby.map(n => n.uni).join(',');
    const primary = p.nearby[0];
    const tagHTML = p.tag
      ? `<span class="room__tag${tagClass(p.tag) ? ` room__tag--${tagClass(p.tag)}` : ''}">${p.tag}</span>`
      : '';
    return `
      <article class="room" data-room-id="${p.id}" data-unis="${uniList}" tabindex="0" role="button" aria-label="View details for ${p.name}">
        <div class="room__media">
          <img src="https://images.unsplash.com/${p.image}?w=600&h=420&fit=crop&q=80" alt="${p.name}" loading="lazy" width="600" height="420" />
          ${tagHTML}
        </div>
        <div class="room__body">
          <h3>${p.name}</h3>
          <p class="room__loc">${p.area} · ${primary.walk} min walk to ${primary.uni}${p.nearby.length > 1 ? ` · +${p.nearby.length - 1}` : ''}</p>
          <ul class="room__amen">
            ${p.shortAmen.map(a => `<li>${a}</li>`).join('')}
          </ul>
          <div class="room__price">
            <span>From <strong>£${p.priceFrom}</strong>/wk</span>
            <button type="button" class="btn btn--ghost btn--sm" data-action="view-room">View room →</button>
          </div>
        </div>
      </article>`;
  };

  const roomsGrid = $('#roomsGrid');
  const roomsEmpty = $('#roomsEmpty');
  const roomsCount = $('#roomsCount');

  // Render all rooms once on load
  if (roomsGrid) {
    roomsGrid.innerHTML = properties.map(renderRoomCard).join('');
    if (roomsCount) roomsCount.textContent = properties.length;

    // Per-card click handler (delegated)
    roomsGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.room');
      if (!card) return;
      openRoomModal(card.dataset.roomId);
    });
    // Keyboard support (Enter / Space)
    roomsGrid.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('.room');
      if (!card) return;
      e.preventDefault();
      openRoomModal(card.dataset.roomId);
    });
  }

  /* -- Filter --------------------------------------------------------- */
  let currentFilter = 'all';
  let lastFocusedCard = null;

  const applyFilter = () => {
    if (!roomsGrid) return;
    let visible = 0;
    $$('.room', roomsGrid).forEach(card => {
      const unis = (card.dataset.unis || '').split(',');
      const matches = currentFilter === 'all' || unis.includes(currentFilter);
      card.hidden = !matches;
      if (matches) visible++;
    });
    if (roomsEmpty) roomsEmpty.hidden = visible > 0;
    if (roomsCount) roomsCount.textContent = visible;
    track('room_filter', { filter: currentFilter, visible });
  };

  $$('.room-filter__pill').forEach(pill => {
    pill.addEventListener('click', () => {
      $$('.room-filter__pill').forEach(p => {
        p.classList.remove('is-active');
        p.setAttribute('aria-selected', 'false');
      });
      pill.classList.add('is-active');
      pill.setAttribute('aria-selected', 'true');
      currentFilter = pill.dataset.filter;
      applyFilter();
    });
  });

  /* -- Modal ---------------------------------------------------------- */
  const modal       = $('#roomModal');
  const modalImage  = $('#modalImage');
  const modalTag    = $('#modalTag');
  const modalTitle  = $('#modalTitle');
  const modalLoc    = $('#modalLoc');
  const modalPrice  = $('#modalPrice');
  const modalTypes  = $('#modalTypes');
  const modalDesc   = $('#modalDesc');
  const modalAmen   = $('#modalAmen');
  const modalFacts  = $('#modalFacts');
  const modalReserve = $('#modalReserve');
  const modalWa     = $('#modalWa');

  let modalRoomName = null;

  const openRoomModal = (id) => {
    const p = properties.find(x => x.id === id);
    if (!p || !modal) return;
    lastFocusedCard = document.activeElement;
    modalRoomName = p.name;

    modalImage.src = `https://images.unsplash.com/${p.image}?w=1000&h=600&fit=crop&q=85`;
    modalImage.alt = p.name;
    modalTitle.textContent = p.name;
    modalLoc.textContent = `${p.area}, London · ${p.nearby.map(n => `${n.walk} min to ${n.uni}`).join(' · ')}`;
    modalPrice.textContent = `£${p.priceFrom}`;
    modalDesc.textContent = p.description;
    modalTypes.innerHTML = p.roomTypes.map(t => `<li>${t}</li>`).join('');
    modalAmen.innerHTML  = p.amenities.map(a => `<li>${a}</li>`).join('');
    modalFacts.innerHTML = p.facts.map(f => `<li>${f}</li>`).join('');

    if (p.tag) {
      modalTag.textContent = p.tag;
      modalTag.className = `modal__tag${tagClass(p.tag) ? ` modal__tag--${tagClass(p.tag)}` : ''}`;
      modalTag.hidden = false;
    } else {
      modalTag.hidden = true;
    }

    // Pre-fill the WhatsApp link with the room name
    if (modalWa) {
      const msg = encodeURIComponent(`Hi Casita, I'd like to know more about ${p.name} (${p.area}) from £${p.priceFrom}/wk.`);
      modalWa.href = `https://wa.me/447000000000?text=${msg}`;
    }

    modal.hidden = false;
    document.body.classList.add('modal-open');
    // Focus management
    setTimeout(() => $('.modal__close', modal)?.focus(), 80);
    track('room_view', { room: p.id, price: p.priceFrom });
  };

  const closeRoomModal = () => {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove('modal-open');
    modalRoomName = null;
    // Return focus
    if (lastFocusedCard && typeof lastFocusedCard.focus === 'function') {
      try { lastFocusedCard.focus({ preventScroll: true }); } catch (_) {}
    }
  };

  // Modal close handlers
  if (modal) {
    $$('[data-modal-close]', modal).forEach(el => {
      el.addEventListener('click', closeRoomModal);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.hidden) closeRoomModal();
    });
    // Basic focus trap — when tab reaches end of modal, loop to top
    modal.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const focusable = $$('button, a, [tabindex="0"]', modal).filter(el => !el.hidden && el.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last  = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  /* -- Modal → Form integration -------------------------------------- */
  const formInterest      = $('#formInterest');
  const formInterestName  = $('#formInterestName');
  const formInterestClear = $('#formInterestClear');
  const interestedRoomFld = $('#f-room');

  const setInterestedRoom = (name) => {
    if (!interestedRoomFld || !formInterest || !formInterestName) return;
    interestedRoomFld.value = name || '';
    if (name) {
      formInterestName.textContent = name;
      formInterest.hidden = false;
    } else {
      formInterest.hidden = true;
    }
  };

  if (modalReserve) {
    modalReserve.addEventListener('click', () => {
      if (!modalRoomName) return;
      const name = modalRoomName;
      setInterestedRoom(name);
      track('room_reserve', { room: name });
      closeRoomModal();
      // Scroll to form, then focus the first empty field
      const form = $('#leadForm');
      if (form) {
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => {
          const firstEmpty = ['f-name', 'f-email', 'f-phone'].map(id => $('#' + id)).find(el => el && !el.value);
          if (firstEmpty) firstEmpty.focus({ preventScroll: true });
        }, 450);
      }
    });
  }

  if (formInterestClear) {
    formInterestClear.addEventListener('click', () => {
      setInterestedRoom(null);
      track('room_interest_clear');
    });
  }
})();
