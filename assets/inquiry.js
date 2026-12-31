/* Prepares an English inquiry draft addressed to sales@shanchengelectric.com with mailto, copy and download actions. */
(() => {
  const SALES_EMAIL = 'sales@shanchengelectric.com';
  const MAX_MAILTO_LEN = 1850;
  const MAX_SUBJECT_ENC = 240;
  const form = document.querySelector('#quoteForm');
  if (!form) return;
  const $ = selector => form.querySelector(selector);
  const query = new URLSearchParams(location.search);
  for (const key of ['req', 'product']) {
    const select = form.elements.namedItem(key), value = query.get(key);
    if (value && [...select.options].some(option => option.value === value)) select.value = value;
  }

  const terms = form.elements.namedItem('incoterm');
  const other = form.elements.namedItem('incoterm_other');
  const syncTerms = () => {
    const custom = terms.value === 'other';
    $('#other-terms').hidden = other.disabled = !custom;
    other.required = custom;
    if (!custom) other.value = '';
  };
  terms.addEventListener('change', syncTerms);
  other.addEventListener('input', () => other.setCustomValidity(''));
  form.addEventListener('reset', () => queueMicrotask(syncTerms));
  window.addEventListener('pageshow', syncTerms);
  syncTerms();

  const copyPhone = document.querySelector('[data-phone]');
  copyPhone?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(copyPhone.dataset.phone);
      copyPhone.textContent = 'Copied ✓';
      setTimeout(() => { copyPhone.textContent = 'Copy number'; }, 2000);
    } catch {
      window.prompt('Copy WhatsApp number', copyPhone.dataset.phone);
    }
  });

  /* Safe Unicode-aware truncation by URI-encoded length (never splits surrogate pairs). */
  const encodeCap = (text, maxEncoded, suffix = '') => {
    const clean = String(text || '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
    const full = encodeURIComponent(clean);
    if (full.length <= maxEncoded) return { encoded: full, truncated: false };
    const sufEnc = encodeURIComponent(suffix);
    const budget = Math.max(0, maxEncoded - sufEnc.length);
    let out = '';
    for (const ch of Array.from(clean)) {
      const piece = encodeURIComponent(ch);
      if (out.length + piece.length > budget) break;
      out += piece;
    }
    return { encoded: out + sufEnc, truncated: true };
  };

  const result = $('#draftResult'), output = $('#draftText'), status = $('#draftStatus');
  const emailLink = $('#emailDraft');
  const submit = $('button[type=submit]');
  let submitting = false;
  let lastDelivered = false;
  const reset = () => {
    if (submitting) return;
    lastDelivered = false;
    result.hidden = true;
    status.textContent = output.value = '';
    if (emailLink) emailLink.href = 'mailto:' + SALES_EMAIL;
  };
  form.addEventListener('input', reset);
  form.addEventListener('change', reset);
  form.addEventListener('reset', reset);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitting) return;
    const data = new FormData(form);
    const get = key => String(data.get(key) || '').trim();
    const honeyVal = get('_honey');
    if (get('incoterm') === 'other' && !get('incoterm_other')) {
      other.setCustomValidity('Please specify your delivery terms.');
      other.reportValidity();
      other.focus();
      return;
    }
    const selected = key => form.elements.namedItem(key).selectedOptions[0].textContent;
    const req = selected('req'), product = selected('product');
    const deliveryTerms = get('incoterm') === 'other' ? get('incoterm_other') : selected('incoterm');
    const interest = {
      quote: 'Please quote for the product below.',
      sample: 'Could you confirm evaluation sample availability, sample fee and courier details?',
      datasheet: 'Please share the relevant datasheet and available drawings.',
      audit: 'I would like to arrange a factory audit or visit.'
    };
    const details = [
      ['Product', product], ['Model / part number', get('model')],
      ['Annual quantity', get('qty')], ['Country', get('country')],
      ['Delivery terms (Incoterms)', deliveryTerms]
    ].filter(([, value]) => value).map(([label, value]) => label + ': ' + value);
    const signature = [get('name'), get('company'), get('email')].filter(Boolean).join('\n');
    const subject = req + ' — ' + (get('model') || product);
    const body = [
      'Dear Shancheng Electric team,', interest[get('req')], details.join('\n'),
      get('msg'), 'Best regards,' + (signature ? '\n' + signature : '')
    ].filter(Boolean).join('\n\n');
    const draftContent = ['To: ' + SALES_EMAIL, 'Subject: ' + subject, '', body].join('\n');

    let mailtoHref = 'mailto:' + SALES_EMAIL;
    let mailtoTruncated = false;
    if (emailLink) {
      try {
        const prefix = 'mailto:' + SALES_EMAIL + '?subject=';
        const subPart = encodeCap(subject, MAX_SUBJECT_ENC, '…');
        const bodyBudget = Math.max(0, MAX_MAILTO_LEN - prefix.length - subPart.encoded.length - '&body='.length);
        const tailNote = '\n\n[Truncated for mailto link — please copy full text from the page.]';
        const bodyPart = encodeCap(body, bodyBudget, tailNote);
        mailtoTruncated = subPart.truncated || bodyPart.truncated;
        mailtoHref = prefix + subPart.encoded + '&body=' + bodyPart.encoded;
      } catch {
        mailtoHref = 'mailto:' + SALES_EMAIL;
        mailtoTruncated = true;
      }
    }

    /* Send inquiry directly to sales@shanchengelectric.com via FormSubmit AJAX; fall back to mailto draft if unavailable. */
    const emailVal = get('email');
    let delivered = false;
    submitting = true;
    const lockable = [...form.querySelectorAll('input, select, textarea, button')].filter(el => el !== output);
    const prevDisabled = lockable.map(el => el.disabled);
    const origLabel = submit.textContent;
    try {
      if (!honeyVal && emailVal && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailVal) && location.protocol.startsWith('http')) {
        lockable.forEach(el => { el.disabled = true; });
        submit.textContent = 'Sending inquiry…';
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 6000);
          try {
            const res = await fetch('https://formsubmit.co/ajax/' + SALES_EMAIL, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
              signal: ctrl.signal,
              body: JSON.stringify({
                _subject: '[Website Inquiry] ' + subject,
                _replyto: emailVal,
                _template: 'table',
                _captcha: 'false',
                _honey: honeyVal,
                Request: req,
                Product: product,
                Model: get('model') || '-',
                AnnualQuantity: get('qty') || '-',
                BuyerName: get('name') || '-',
                Company: get('company') || '-',
                Email: emailVal,
                DeliveryTerms: deliveryTerms,
                Country: get('country') || '-',
                Message: get('msg') || '-'
              })
            });
            if (res.ok) {
              const json = await res.json().catch(() => ({}));
              if (json && (json.success === 'true' || json.success === true)) delivered = true;
            }
          } finally {
            clearTimeout(timer);
          }
        } catch {
          delivered = false;
        } finally {
          lockable.forEach((el, idx) => { el.disabled = prevDisabled[idx]; });
          submit.textContent = origLabel;
        }
      }
    } finally {
      submitting = false;
    }

    lastDelivered = delivered;
    output.value = draftContent;
    if (emailLink) emailLink.href = mailtoHref;
    status.textContent = delivered
      ? 'Inquiry sent directly to ' + SALES_EMAIL + '. Our engineering team will review your specifications and follow up (copy saved below; only open in email if you wish to attach CAD drawings).'
      : (mailtoTruncated
        ? 'Full draft ready below. Because the message is long, use Copy text or Download .txt and send to ' + SALES_EMAIL + '.'
        : 'Draft ready for ' + SALES_EMAIL + '. Open in your email app (attach drawings there), or copy / download it.');
    result.hidden = false;
    output.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'nearest' });
  });
  $('#copyDraft').addEventListener('click', async () => {
    const text = output.value;
    try {
      await navigator.clipboard.writeText(text);
      if (output.value === text) {
        status.textContent = lastDelivered
          ? 'Draft copied to your clipboard (your inquiry has already been sent to ' + SALES_EMAIL + ').'
          : 'Draft copied to your clipboard. Send to ' + SALES_EMAIL + '.';
      }
    } catch {
      if (output.value !== text) return;
      output.focus();
      output.select();
      status.textContent = lastDelivered
        ? 'Text selected for your records (your inquiry has already been sent to ' + SALES_EMAIL + ').'
        : 'Text selected. Copy it and send to ' + SALES_EMAIL + ', or download the file.';
    }
  });
  $('#saveDraft').addEventListener('click', () => {
    const file = new Blob(['\uFEFF', output.value.replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = 'Shancheng-Electric-Inquiry.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  });
  submit.disabled = false;
  const hint = $('#draftHint');
  hint.textContent = '';
  hint.append('Sends via FormSubmit to ');
  const a = document.createElement('a');
  a.href = 'mailto:' + SALES_EMAIL;
  a.textContent = SALES_EMAIL;
  hint.append(a, '. A draft is also saved below for emailing drawings.');
})();
