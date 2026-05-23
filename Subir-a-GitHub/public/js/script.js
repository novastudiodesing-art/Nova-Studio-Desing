// ============================================
// NOVA STUDIO — Axion Style Interactive Scripts
// ============================================

document.addEventListener('DOMContentLoaded', () => {

    // — Live Clock (CDMX timezone)
    function updateClock() {
        const now = new Date();
        const options = { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit', hour12: false };
        const time = now.toLocaleTimeString('es-MX', options);
        const navClock = document.getElementById('navClock');
        const mobileClock = document.getElementById('mobileClock');
        if (navClock) navClock.textContent = `${time} en CDMX`;
        if (mobileClock) mobileClock.textContent = `${time} en CDMX`;
    }
    updateClock();
    setInterval(updateClock, 1000);

    // — Navbar scroll effect
    const navbar = document.getElementById('navbar');
    if (navbar) {
        window.addEventListener('scroll', () => {
            navbar.classList.toggle('scrolled', window.scrollY > 50);
        });
    }

    // — Mobile nav toggle
    const navToggle = document.getElementById('navToggle');
    const mobileMenu = document.getElementById('mobileMenu');
    const mobileBackdrop = document.getElementById('mobileBackdrop');

    if (navToggle && mobileMenu) {
        navToggle.addEventListener('click', () => {
            const isOpen = mobileMenu.classList.contains('open');
            if (isOpen) {
                closeMobileMenu();
            } else {
                mobileMenu.classList.add('open');
                navToggle.classList.add('active');
                document.body.style.overflow = 'hidden';
            }
        });

        if (mobileBackdrop) {
            mobileBackdrop.addEventListener('click', closeMobileMenu);
        }

        // Close on link click
        mobileMenu.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', closeMobileMenu);
        });
    }

    function closeMobileMenu() {
        if (mobileMenu) mobileMenu.classList.remove('open');
        if (navToggle) navToggle.classList.remove('active');
        document.body.style.overflow = '';
    }

    // — Active nav link on scroll
    const sections = document.querySelectorAll('section[id]');
    const navLinksDesktop = document.querySelectorAll('.nav-links .nav-link');

    window.addEventListener('scroll', () => {
        const scrollY = window.scrollY + 120;
        sections.forEach(section => {
            const top = section.offsetTop;
            const height = section.offsetHeight;
            const id = section.getAttribute('id');
            navLinksDesktop.forEach(link => {
                if (link.getAttribute('href') === `#${id}`) {
                    link.classList.toggle('active', scrollY >= top && scrollY < top + height);
                }
            });
        });
    });

    // — Scroll animations (Intersection Observer)
    const animatedElements = document.querySelectorAll('[data-animate]');
    
    // Pre-process blur-text elements
    animatedElements.forEach(el => {
        if (el.dataset.animate === 'blur-text') {
            const childNodes = Array.from(el.childNodes);
            el.innerHTML = '';
            childNodes.forEach(node => {
                if (node.nodeType === Node.TEXT_NODE) {
                    const words = node.textContent.split(/\s+/).filter(w => w.trim().length > 0);
                    words.forEach(word => {
                        const span = document.createElement('span');
                        span.className = 'blur-word';
                        span.textContent = word;
                        el.appendChild(span);
                        el.appendChild(document.createTextNode(' '));
                    });
                } else if (node.nodeType === Node.ELEMENT_NODE) {
                    const wrapper = document.createElement('span');
                    wrapper.className = 'blur-word';
                    wrapper.appendChild(node.cloneNode(true));
                    el.appendChild(wrapper);
                    el.appendChild(document.createTextNode(' '));
                }
            });
        }
    });

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const target = entry.target;
                const delay = parseInt(target.dataset.delay || 0);
                
                if (target.dataset.animate === 'blur-text') {
                    setTimeout(() => {
                        const words = target.querySelectorAll('.blur-word');
                        words.forEach((word, index) => {
                            setTimeout(() => {
                                word.classList.add('visible');
                            }, index * 100);
                        });
                        target.classList.add('visible');
                    }, delay);
                } else {
                    setTimeout(() => {
                        target.classList.add('visible');
                    }, delay);
                }
                observer.unobserve(target);
            }
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    animatedElements.forEach(el => observer.observe(el));

    // — Counter animation
    const counters = document.querySelectorAll('.stat-number[data-count]');
    const counterObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const target = parseInt(entry.target.dataset.count);
                animateCounter(entry.target, target);
                counterObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.5 });

    counters.forEach(el => counterObserver.observe(el));

    function animateCounter(el, target) {
        let current = 0;
        const increment = target / 60;
        const duration = 1500;
        const stepTime = duration / 60;

        const timer = setInterval(() => {
            current += increment;
            if (current >= target) {
                el.textContent = target;
                clearInterval(timer);
            } else {
                el.textContent = Math.floor(current);
            }
        }, stepTime);
    }

    // — Form submission (connected to backend)
    const form = document.getElementById('contactForm');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = form.querySelector('.btn-primary');
            const textRoll = btn.querySelector('.text-roll');
            const originalHTML = textRoll ? textRoll.innerHTML : btn.innerHTML;

            const name = document.getElementById('name').value;
            const email = document.getElementById('email').value;
            const message = document.getElementById('message').value;

            btn.disabled = true;
            if (textRoll) {
                textRoll.innerHTML = '<span>Enviando...</span>';
            }
            btn.style.opacity = '0.7';

            try {
                const response = await fetch('/api/contact', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, email, message })
                });

                const data = await response.json();

                if (data.success) {
                    if (textRoll) textRoll.innerHTML = '<span>¡Enviado! ✓</span>';
                    btn.style.background = '#14b8a6';
                    btn.style.opacity = '1';
                    form.reset();
                } else {
                    if (textRoll) textRoll.innerHTML = `<span>${data.error}</span>`;
                    btn.style.background = '#ef4444';
                    btn.style.opacity = '1';
                }
            } catch (err) {
                if (textRoll) textRoll.innerHTML = '<span>Error de conexión</span>';
                btn.style.background = '#ef4444';
                btn.style.opacity = '1';
            }

            setTimeout(() => {
                if (textRoll) textRoll.innerHTML = originalHTML;
                btn.style.background = '';
                btn.style.opacity = '';
                btn.disabled = false;
            }, 2000);
        });
    }

    // — Newsletter subscription (connected to backend)
    const subscribeForm = document.getElementById('subscribeForm');
    if (subscribeForm) {
        subscribeForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = subscribeForm.querySelector('.newsletter-btn');
            const originalHTML = btn.innerHTML;
            const email = document.getElementById('subscribeEmail').value;

            btn.disabled = true;
            btn.innerHTML = '<span>Enviando...</span>';

            try {
                const response = await fetch('/api/subscribe', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email })
                });

                const data = await response.json();

                if (data.success) {
                    btn.innerHTML = '<span>¡Suscrito! ✓</span>';
                    btn.style.background = '#14b8a6';
                    subscribeForm.reset();
                } else {
                    btn.innerHTML = `<span>${data.error}</span>`;
                    btn.style.background = '#ef4444';
                }
            } catch (err) {
                btn.innerHTML = '<span>Error de conexión</span>';
                btn.style.background = '#ef4444';
            }

            setTimeout(() => {
                btn.innerHTML = originalHTML;
                btn.style.background = '';
                btn.disabled = false;
            }, 3000);
        });
    }

    // — Escape key closes mobile menu
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeMobileMenu();
    });

    // — Nova Object: Mouse-interactive 3D rotation
    const novaVisual = document.querySelector('.hero-nova-visual');
    const novaObject = document.querySelector('.hero-nova-visual .nova-object');
    if (novaVisual && novaObject) {
        let targetRotX = 0, targetRotY = 0;
        let currentRotX = 0, currentRotY = 0;

        novaVisual.addEventListener('mousemove', (e) => {
            const rect = novaVisual.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;
            const mouseX = e.clientX - centerX;
            const mouseY = e.clientY - centerY;

            // Map mouse position to rotation (max ±35 degrees)
            targetRotY = (mouseX / (rect.width / 2)) * 35;
            targetRotX = -(mouseY / (rect.height / 2)) * 35;
        });

        novaVisual.addEventListener('mouseleave', () => {
            targetRotX = 0;
            targetRotY = 0;
        });

        function animateNova() {
            // Smooth lerp towards target
            currentRotX += (targetRotX - currentRotX) * 0.08;
            currentRotY += (targetRotY - currentRotY) * 0.08;
            novaObject.style.transform = `perspective(600px) rotateX(${currentRotX}deg) rotateY(${currentRotY}deg)`;
            requestAnimationFrame(animateNova);
        }
        animateNova();
    }

    // — Service Modal Logic
    const serviceModal = document.getElementById('serviceModal');
    const serviceModalClose = document.getElementById('serviceModalClose');
    const serviceModalBody = document.getElementById('serviceModalBody');
    const modalTriggers = document.querySelectorAll('.service-modal-trigger');

    if (serviceModal && serviceModalClose && serviceModalBody) {
        function openModal(serviceId) {
            // pageData comes from info.js which is loaded before script.js
            if (typeof pageData !== 'undefined' && pageData[serviceId]) {
                const data = pageData[serviceId];
                serviceModalBody.innerHTML = `<h1>${data.title}</h1>${data.body}`;
                serviceModal.classList.add('active');
                document.body.style.overflow = 'hidden'; // Prevent background scrolling
            }
        }

        function closeModal() {
            serviceModal.classList.remove('active');
            document.body.style.overflow = '';
            // Clear content after animation
            setTimeout(() => {
                if (!serviceModal.classList.contains('active')) {
                    serviceModalBody.innerHTML = '';
                }
            }, 400);
        }

        modalTriggers.forEach(trigger => {
            trigger.addEventListener('click', (e) => {
                e.preventDefault();
                const serviceId = trigger.getAttribute('data-service');
                openModal(serviceId);
            });
        });

        serviceModalClose.addEventListener('click', closeModal);

        // Close on outside click
        serviceModal.addEventListener('click', (e) => {
            if (e.target === serviceModal) {
                closeModal();
            }
        });

        // Close on Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && serviceModal.classList.contains('active')) {
                closeModal();
            }
        });
    }

    // — Chatbot Logic
    const chatbotToggle = document.getElementById('chatbotToggle');
    const chatbotWindow = document.getElementById('chatbotWindow');
    const chatIcon = document.querySelector('.chat-icon');
    const closeIcon = document.querySelector('.close-icon');
    const chatbotForm = document.getElementById('chatbotForm');
    const chatbotInput = document.getElementById('chatbotInput');
    const chatbotMessages = document.getElementById('chatbotMessages');

    if (chatbotToggle && chatbotWindow) {
        chatbotToggle.addEventListener('click', () => {
            const isActive = chatbotWindow.classList.toggle('active');
            if (isActive) {
                chatIcon.style.display = 'none';
                closeIcon.style.display = 'block';
                chatbotInput.focus();
            } else {
                chatIcon.style.display = 'block';
                closeIcon.style.display = 'none';
            }
        });

        // Function to append a message to the chat
        function appendMessage(text, sender) {
            const msgDiv = document.createElement('div');
            msgDiv.className = `chat-message ${sender}-message`;
            msgDiv.innerHTML = `<div class="message-bubble">${text}</div>`;
            chatbotMessages.appendChild(msgDiv);
            chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
        }

        // Function to show/remove typing indicator
        function toggleTypingIndicator(show) {
            if (show) {
                const indicatorDiv = document.createElement('div');
                indicatorDiv.className = 'chat-message bot-message typing-indicator-container';
                indicatorDiv.innerHTML = `
                    <div class="message-bubble typing-indicator">
                        <div class="typing-dot"></div>
                        <div class="typing-dot"></div>
                        <div class="typing-dot"></div>
                    </div>`;
                chatbotMessages.appendChild(indicatorDiv);
                chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
            } else {
                const indicator = document.querySelector('.typing-indicator-container');
                if (indicator) indicator.remove();
            }
        }

        chatbotForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const message = chatbotInput.value.trim();
            if (!message) return;

            // Display user message
            appendMessage(message, 'user');
            chatbotInput.value = '';
            
            // Show typing indicator
            toggleTypingIndicator(true);

            try {
                // Send to backend
                const response = await fetch('/api/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ message })
                });
                
                const data = await response.json();
                toggleTypingIndicator(false);

                if (data.success) {
                    appendMessage(data.reply, 'bot');
                } else {
                    appendMessage("Lo siento, tuve un problema interno. " + (data.error || ""), 'bot');
                }
            } catch (error) {
                toggleTypingIndicator(false);
                appendMessage("Error de conexión. Intenta de nuevo.", 'bot');
            }
        });
    }
});
