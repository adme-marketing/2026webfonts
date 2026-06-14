/* ============================================================
   ADMe Marketing — Main JS 2026
   Custom cursor, scroll reveal, nav, FAQ, magnetic buttons
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {

  /* ── PAGE LOADER ─────────────────────────────────────── */
  const loader = document.querySelector('.loader');
  if (loader) {
    window.addEventListener('load', () => {
      setTimeout(() => {
        loader.classList.add('hidden');
        document.body.style.overflow = '';
        initHeroAnimations();
      }, 900);
    });
    document.body.style.overflow = 'hidden';
  }

  /* ── CUSTOM CURSOR ───────────────────────────────────── */
  const cursor = document.querySelector('.cursor');
  const cursorRing = document.querySelector('.cursor-ring');

  if (cursor && cursorRing && window.innerWidth > 768) {
    let mouseX = -100, mouseY = -100;
    let ringX = -100, ringY = -100;
    let isMoving = false;
    let rafId;

    document.addEventListener('mousemove', e => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!isMoving) {
        isMoving = true;
        animateCursor();
      }
    });

    function animateCursor() {
      cursor.style.left = mouseX + 'px';
      cursor.style.top = mouseY + 'px';

      ringX += (mouseX - ringX) * 0.12;
      ringY += (mouseY - ringY) * 0.12;
      cursorRing.style.left = ringX + 'px';
      cursorRing.style.top = ringY + 'px';

      rafId = requestAnimationFrame(animateCursor);
    }

    document.addEventListener('mousedown', () => {
      cursor.classList.add('clicking');
      cursorRing.classList.add('hovering');
    });

    document.addEventListener('mouseup', () => {
      cursor.classList.remove('clicking');
      cursorRing.classList.remove('hovering');
    });

    const hoverTargets = 'a, button, .btn, .service-card, .blog-card, .package-card, .faq-question, .offer-package, .filter-btn';

    document.querySelectorAll(hoverTargets).forEach(el => {
      el.addEventListener('mouseenter', () => {
        cursor.classList.add('hovering');
        cursorRing.classList.add('hovering');
      });
      el.addEventListener('mouseleave', () => {
        cursor.classList.remove('hovering');
        cursorRing.classList.remove('hovering');
      });
    });
  }

  /* ── NAVIGATION ──────────────────────────────────────── */
  const nav = document.querySelector('.nav');
  if (nav) {
    const onScroll = () => {
      nav.classList.toggle('scrolled', window.scrollY > 40);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ── MOBILE MENU ─────────────────────────────────────── */
  const burger = document.querySelector('.burger');
  const mobileNav = document.querySelector('.mobile-nav');

  if (burger && mobileNav) {
    burger.addEventListener('click', () => {
      const isOpen = burger.classList.toggle('open');
      mobileNav.classList.toggle('open', isOpen);
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });

    mobileNav.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        burger.classList.remove('open');
        mobileNav.classList.remove('open');
        document.body.style.overflow = '';
      });
    });
  }

  /* ── SCROLL REVEAL ───────────────────────────────────── */
  const reveals = document.querySelectorAll('.reveal, .reveal-left, .reveal-right, .reveal-scale');

  if (reveals.length) {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('active');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });

    reveals.forEach(el => revealObserver.observe(el));
  }

  /* ── COUNTER ANIMATION ───────────────────────────────── */
  const counters = document.querySelectorAll('[data-count]');

  if (counters.length) {
    const counterObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          counterObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });

    counters.forEach(el => counterObserver.observe(el));
  }

  function animateCounter(el) {
    const target = parseFloat(el.dataset.count);
    const suffix = el.dataset.suffix || '';
    const prefix = el.dataset.prefix || '';
    const duration = 1800;
    const start = performance.now();

    const update = (now) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = target * eased;
      el.textContent = prefix + (Number.isInteger(target) ? Math.floor(value) : value.toFixed(1)) + suffix;
      if (progress < 1) requestAnimationFrame(update);
    };

    requestAnimationFrame(update);
  }

  /* ── HERO WORD ANIMATIONS ────────────────────────────── */
  function initHeroAnimations() {
    const words = document.querySelectorAll('.hero-word');
    words.forEach((word, i) => {
      setTimeout(() => word.classList.add('visible'), i * 120);
    });

    const heroEl = document.querySelector('.hero-tag, .hero-sub, .hero-ctas');
    if (heroEl) {
      document.querySelectorAll('.hero-tag, .hero-sub, .hero-ctas, .hero-scroll').forEach((el, i) => {
        setTimeout(() => {
          el.style.opacity = '1';
          el.style.transform = 'translateY(0)';
        }, 600 + i * 150);
      });
    }
  }

  document.querySelectorAll('.hero-tag, .hero-sub, .hero-ctas, .hero-scroll').forEach(el => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(20px)';
    el.style.transition = 'opacity 0.8s cubic-bezier(0.16,1,0.3,1), transform 0.8s cubic-bezier(0.16,1,0.3,1)';
  });

  if (!document.querySelector('.loader')) {
    initHeroAnimations();
  }

  /* ── FAQ ACCORDION ───────────────────────────────────── */
  document.querySelectorAll('.faq-question').forEach(question => {
    question.addEventListener('click', () => {
      const item = question.closest('.faq-item');
      const isOpen = item.classList.contains('open');

      document.querySelectorAll('.faq-item.open').forEach(open => {
        if (open !== item) open.classList.remove('open');
      });

      item.classList.toggle('open', !isOpen);
    });
  });

  /* ── BLOG FILTERS ────────────────────────────────────── */
  const filterBtns = document.querySelectorAll('.filter-btn');
  const blogCards = document.querySelectorAll('.blog-card[data-category]');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const category = btn.dataset.filter;

      blogCards.forEach(card => {
        if (category === 'all' || card.dataset.category === category) {
          card.style.display = '';
          card.style.opacity = '0';
          card.style.transform = 'translateY(16px)';
          setTimeout(() => {
            card.style.transition = 'opacity 0.4s, transform 0.4s';
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
          }, 10);
        } else {
          card.style.display = 'none';
        }
      });
    });
  });

  /* ── MAGNETIC BUTTONS ────────────────────────────────── */
  if (window.innerWidth > 768) {
    document.querySelectorAll('.btn-magnetic').forEach(btn => {
      btn.addEventListener('mousemove', e => {
        const rect = btn.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = (e.clientX - cx) * 0.35;
        const dy = (e.clientY - cy) * 0.35;
        btn.style.transform = `translate(${dx}px, ${dy}px)`;
      });

      btn.addEventListener('mouseleave', () => {
        btn.style.transform = '';
        btn.style.transition = 'transform 0.5s cubic-bezier(0.16,1,0.3,1)';
        setTimeout(() => btn.style.transition = '', 500);
      });
    });
  }

  /* ── PAGE TRANSITION ─────────────────────────────────── */
  const overlay = document.querySelector('.page-overlay');

  if (overlay) {
    overlay.style.transform = 'translateY(-100%)';

    document.querySelectorAll('a[href]').forEach(link => {
      const href = link.getAttribute('href');
      if (href && !href.startsWith('#') && !href.startsWith('mailto') && !href.startsWith('tel') && !href.startsWith('http')) {
        link.addEventListener('click', e => {
          e.preventDefault();
          overlay.style.transform = 'translateY(0)';
          overlay.style.transition = 'transform 0.45s cubic-bezier(0.16,1,0.3,1)';
          setTimeout(() => window.location.href = href, 460);
        });
      }
    });
  }

  /* ── MARQUEE PAUSE ON HOVER (redundant but explicit) ─── */
  document.querySelectorAll('.marquee').forEach(marquee => {
    marquee.addEventListener('mouseenter', () => {
      marquee.querySelectorAll('.marquee-track').forEach(t => {
        t.style.animationPlayState = 'paused';
      });
    });
    marquee.addEventListener('mouseleave', () => {
      marquee.querySelectorAll('.marquee-track').forEach(t => {
        t.style.animationPlayState = 'running';
      });
    });
  });

  /* ── SMOOTH SCROLL FOR ANCHOR LINKS ─────────────────── */
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
      const target = document.querySelector(link.getAttribute('href'));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  /* ── NEWSLETTER FORM ─────────────────────────────────── */
  const newsletterForm = document.querySelector('.newsletter-form');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', e => {
      e.preventDefault();
      const btn = newsletterForm.querySelector('button');
      const input = newsletterForm.querySelector('input');
      if (input.value) {
        btn.textContent = 'You\'re in!';
        btn.style.background = 'var(--koekie)';
        input.value = '';
        setTimeout(() => {
          btn.textContent = 'Subscribe →';
          btn.style.background = '';
        }, 3000);
      }
    });
  }

  /* ── CONTACT FORM ────────────────────────────────────── */
  const contactForm = document.querySelector('.contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', e => {
      e.preventDefault();
      const btn = contactForm.querySelector('.form-submit .btn');
      btn.textContent = 'Message sent ✓';
      btn.style.background = 'var(--koekie)';
      setTimeout(() => {
        btn.textContent = 'Send Message →';
        btn.style.background = '';
      }, 3000);
    });
  }

});
