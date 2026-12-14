const faq = document.querySelector('.faq');
if (faq) {
  const field = faq.querySelector('input');
  const items = [...faq.querySelectorAll('.faq-item')];
  const status = faq.querySelector('[data-faq-status]');
  field.closest('label').hidden = false;
  field.addEventListener('input', () => {
    const query = field.value.trim().toLowerCase();
    let count = 0;
    for (const item of items) {
      item.hidden = !item.textContent.toLowerCase().includes(query);
      if (!item.hidden) count++;
    }
    status.textContent = count === 0 ? 'No matching questions.' : count + (count === 1 ? ' question found.' : ' questions found.');
  });
}

const contact = document.querySelector('.contact-form');
if (contact) {
  contact.hidden = false;
  contact.addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(contact);
    const subject = 'Uccaara ' + contact.dataset.market + ' Boxster enquiry';
    const body = [
      'Name: ' + fields.get('name'),
      'Work email: ' + fields.get('email'),
      'Organisation: ' + fields.get('company'),
      '',
      fields.get('workflow'),
    ].join('\n');
    const status = contact.querySelector('[data-contact-status]');
    status.textContent = 'Your email client will open with a draft. Review and send it there.';
    window.location.href = 'mailto:' + contact.dataset.inbox + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  });
}

const audioSamples = [...document.querySelectorAll('.sample-card audio')];
for (const sample of audioSamples) {
  sample.addEventListener('play', () => {
    for (const other of audioSamples) {
      if (other !== sample) other.pause();
    }
  });
}

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('entered');
        observer.unobserve(entry.target);
      }
    }
  }, {threshold: .1});
  for (const element of document.querySelectorAll('[data-enter]')) observer.observe(element);
}

const menu = document.querySelector('.mobile-menu');
if (menu) {
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
}
