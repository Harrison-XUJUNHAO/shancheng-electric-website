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
  const reset = () => {
    result.hidden = true;
    status.textContent = output.value = '';
    if (emailLink) emailLink.href = 'mailto:' + SALES_EMAIL;
  };
  form.addEventListener('input', reset);
  form.addEventListener('change', reset);
  form.addEventListener('reset', reset);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(form);
    const get = key => String(data.get(key) || '').trim();
    const selected = key => form.elements.namedItem(key).selectedOptions[0].textContent;
    const req = selected('req'), product = selected('product');
    const interest = {
      quote: 'Please quote for the product below.',
      sample: 'Could you confirm sample availability and shipping details?',
      datasheet: 'Please share the relevant datasheet and available drawings.',
      audit: 'I would like to arrange a factory audit or visit.'
    };
    const details = [
      ['Product', product], ['Model / part number', get('model')],
      ['Annual quantity', get('qty')], ['Country', get('country')]
    ].filter(([, value]) => value).map(([label, value]) => label + ': ' + value);
    const signature = [get('name'), get('company'), get('email')].filter(Boolean).join('\n');
    const subject = req + ' — ' + (get('model') || product);
    const body = [
      'Dear Shancheng Electric team,', interest[get('req')], details.join('\n'),
      get('msg'), 'Best regards,' + (signature ? '\n' + signature : '')
    ].filter(Boolean).join('\n\n');
    output.value = ['To: ' + SALES_EMAIL, 'Subject: ' + subject, '', body].join('\n');

    let mailtoTruncated = false;
    if (emailLink) {
      try {
        const prefix = 'mailto:' + SALES_EMAIL + '?subject=';
        const subPart = encodeCap(subject, MAX_SUBJECT_ENC, '…');
        const bodyBudget = Math.max(0, MAX_MAILTO_LEN - prefix.length - subPart.encoded.length - '&body='.length);
        const tailNote = '\n\n[Truncated for mailto link — please copy full text from the page.]';
        const bodyPart = encodeCap(body, bodyBudget, tailNote);
        mailtoTruncated = subPart.truncated || bodyPart.truncated;
        emailLink.href = prefix + subPart.encoded + '&body=' + bodyPart.encoded;
      } catch {
        emailLink.href = 'mailto:' + SALES_EMAIL;
        mailtoTruncated = true;
      }
    }

    /* Send inquiry directly to sales@shanchengelectric.com via FormSubmit AJAX; fall back to mailto draft if unavailable. */
    const emailVal = get('email');
    let delivered = false;
    if (emailVal && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailVal) && location.protocol.startsWith('http')) {
      submit.disabled = true;
      const origLabel = submit.textContent;
      submit.textContent = 'Sending inquiry…';
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 12000);
        const res = await fetch('https://formsubmit.co/ajax/' + SALES_EMAIL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          signal: ctrl.signal,
          body: JSON.stringify({
            _subject: '[Website Inquiry] ' + subject,
            _replyto: emailVal,
            _template: 'table',
            _captcha: 'false',
            Request: req,
            Product: product,
            Model: get('model') || '-',
            AnnualQuantity: get('qty') || '-',
            BuyerName: get('name') || '-',
            Company: get('company') || '-',
            Email: emailVal,
            Country: get('country') || '-',
            Message: get('msg') || '-'
          })
        });
        clearTimeout(timer);
        if (res.ok) {
          const json = await res.json().catch(() => ({}));
          if (json && (json.success === 'true' || json.success === true)) delivered = true;
        }
      } catch {
        delivered = false;
      } finally {
        submit.disabled = false;
        submit.textContent = origLabel;
      }
    }

    status.textContent = delivered
      ? 'Inquiry sent directly to ' + SALES_EMAIL + '. We will reply within 1 business day (copy saved below for your records).'
      : (mailtoTruncated
        ? 'Full draft ready below. Because the message is long, use Copy text or Download .txt and send to ' + SALES_EMAIL + '.'
        : 'Draft ready for ' + SALES_EMAIL + '. Open in your email app, or copy / download it.');
    result.hidden = false;
    output.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'nearest' });
  });
  $('#copyDraft').addEventListener('click', async () => {
    const text = output.value;
    try {
      await navigator.clipboard.writeText(text);
      if (output.value === text) status.textContent = 'Draft copied to your clipboard. Send to ' + SALES_EMAIL + '.';
    } catch {
      if (output.value !== text) return;
      output.focus();
      output.select();
      status.textContent = 'Text selected. Copy it and send to ' + SALES_EMAIL + ', or download the file.';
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
  hint.append('Prepares an inquiry addressed to ');
  const a = document.createElement('a');
  a.href = 'mailto:' + SALES_EMAIL;
  a.textContent = SALES_EMAIL;
  hint.append(a, '. Open it in your email app (attach drawings there), or copy / download the text.');
})();
