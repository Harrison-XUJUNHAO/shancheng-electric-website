(function () {
  'use strict';

  function initProjectReferences() {
    var root = document.getElementById('project-references');
    if (!root || root.getAttribute('data-ref-init') === '1') {
      return;
    }
    root.setAttribute('data-ref-init', '1');

    var stage = root.querySelector('.ref-map-stage');
    var mapFrame = root.querySelector('.ref-map-frame');
    var svg = mapFrame ? mapFrame.querySelector('svg') : null;
    var mobileKeysWrap = root.querySelector('.ref-mobile-keys');
    var hintTouch = root.querySelector('.ref-hint-touch');
    var exportBody = root.querySelector('#export-records');

    if (!stage || !mapFrame || !svg || !exportBody) {
      return;
    }

    // Switch SVG from flat img semantics to group so interactive country pin buttons are accessible
    svg.setAttribute('role', 'group');

    var SVG_NS = 'http://www.w3.org/2000/svg';
    var MOBILE_MQ = window.matchMedia ? window.matchMedia('(max-width: 760px)') : null;
    var REDUCED_MQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var MOBILE_HINT_TEXT = hintTouch ? hintTouch.textContent.trim() : '';

    function isMobileView() {
      return MOBILE_MQ ? MOBILE_MQ.matches : window.innerWidth <= 760;
    }

    function syncHintText() {
      if (!hintTouch) {
        return;
      }
      hintTouch.textContent = isMobileView()
        ? (MOBILE_HINT_TEXT || 'Tap a map marker or country button below to inspect project details')
        : 'Tap any country marker on the map to inspect project details';
    }

    syncHintText();

    function normalizeCode(raw) {
      var text = String(raw || '').trim();
      if (/^\d$/.test(text)) {
        return '0' + text;
      }
      return text;
    }

    function extractCodeFromPin(pin) {
      var id = pin.getAttribute('id') || '';
      var match = id.match(/^pin-(\d+)$/);
      if (match) {
        return normalizeCode(match[1]);
      }
      var firstText = pin.querySelector('text');
      return normalizeCode(firstText ? firstText.textContent : '');
    }

    // 1. Parse project records strictly from #export-records DOM (HTML-safe, zero hardcoded data)
    var countryMap = Object.create(null);
    var rowsByCode = Object.create(null);
    var exportRows = Array.prototype.slice.call(exportBody.querySelectorAll('tr'));

    exportRows.forEach(function (tr) {
      var cells = tr.children;
      if (!cells || cells.length < 5) {
        return;
      }

      var codeCell = cells[0];
      var codeSpan = codeCell.querySelector('span');
      var countryStrong = codeCell.querySelector('strong');
      var code = normalizeCode(tr.getAttribute('data-country') || (codeSpan ? codeSpan.textContent : ''));
      if (!code) {
        return;
      }
      if (!tr.getAttribute('data-country')) {
        tr.setAttribute('data-country', code);
      }

      var countryName = countryStrong ? countryStrong.textContent.trim() : codeCell.textContent.trim();
      var project = cells[1].textContent.trim();
      var shipped = cells[2].textContent.trim();
      var buyer = cells[3].textContent.trim();

      var modelSpans = cells[4].querySelectorAll('span');
      var models = [];
      if (modelSpans.length > 0) {
        Array.prototype.forEach.call(modelSpans, function (span) {
          var val = span.textContent.trim();
          if (val) {
            models.push(val);
          }
        });
      } else {
        var rawModels = cells[4].textContent.trim();
        if (rawModels) {
          models = rawModels.split(/\s*,\s*|\s+/).filter(Boolean);
        }
      }

      if (!countryMap[code]) {
        countryMap[code] = {
          code: code,
          country: countryName,
          records: []
        };
      } else if (!countryMap[code].country && countryName) {
        countryMap[code].country = countryName;
      }

      countryMap[code].records.push({
        project: project,
        shipped: shipped,
        buyer: buyer,
        models: models
      });

      if (!rowsByCode[code]) {
        rowsByCode[code] = [];
      }
      rowsByCode[code].push(tr);
    });

    // 2. Create floating popover (desktop/tablet) and docked detail panel (mobile)
    var popover = document.createElement('div');
    popover.className = 'ref-popover';
    popover.setAttribute('role', 'region');
    popover.setAttribute('aria-live', 'polite');
    popover.setAttribute('aria-hidden', 'true');
    stage.appendChild(popover);

    var dock = document.createElement('div');
    dock.className = 'ref-detail-dock';
    dock.setAttribute('role', 'region');
    dock.setAttribute('aria-live', 'polite');
    dock.setAttribute('aria-hidden', 'true');
    if (mobileKeysWrap && mobileKeysWrap.parentNode) {
      mobileKeysWrap.parentNode.insertBefore(dock, mobileKeysWrap.nextSibling);
    } else {
      stage.parentNode.insertBefore(dock, stage.nextSibling);
    }

    // 3. Enhance SVG pins with accessible semantics, generous hit areas, and one-shot animation layers
    var pins = Array.prototype.slice.call(svg.querySelectorAll('.map-pin'));
    var pinByCode = Object.create(null);

    pins.forEach(function (pin, index) {
      var code = extractCodeFromPin(pin);
      if (!code) {
        return;
      }

      pin.setAttribute('data-country', code);
      pin.setAttribute('tabindex', '0');
      pin.setAttribute('role', 'button');
      pin.setAttribute('aria-expanded', 'false');
      pin.style.setProperty('--ref-pin-delay', (index * 35) + 'ms');

      // Ensure fallback country name from SVG text if table has no matching row
      var svgTexts = pin.querySelectorAll('text');
      var fallbackName = svgTexts.length > 1 ? svgTexts[1].textContent.trim() : '';
      if (!countryMap[code] && fallbackName) {
        countryMap[code] = {
          code: code,
          country: fallbackName,
          records: []
        };
      }

      var info = countryMap[code];
      var count = info ? info.records.length : 0;
      var labelName = info && info.country ? info.country : (fallbackName || ('Country ' + code));
      var countLabel = count === 1 ? '1 project reference' : count + ' project references';
      pin.setAttribute('aria-label', labelName + ' — ' + countLabel + ', inspect details');

      // Add invisible hit-area polyline so thin leader lines trigger hover/tap reliably
      var leader = pin.querySelector('polyline');
      if (leader) {
        var hitLine = document.createElementNS(SVG_NS, 'polyline');
        hitLine.setAttribute('points', leader.getAttribute('points') || '');
        hitLine.setAttribute('fill', 'none');
        hitLine.setAttribute('stroke', 'transparent');
        hitLine.setAttribute('stroke-width', '14');
        hitLine.setAttribute('class', 'ref-pin-hit');
        hitLine.setAttribute('aria-hidden', 'true');
        pin.insertBefore(hitLine, leader);

        if (!REDUCED_MQ || !REDUCED_MQ.matches) {
          try {
            var len = Math.ceil(leader.getTotalLength());
            if (len > 0) {
              leader.style.setProperty('--ref-leader-len', String(len));
              leader.style.strokeDasharray = String(len);
              leader.classList.add('ref-leader-anim');
            }
          } catch (err) {
            // Ignore getTotalLength failures in non-rendered environments
          }
        }
      }

      // Add invisible hit-area circle + decorative one-shot ping ring around the pin coordinate
      var circles = pin.querySelectorAll('circle');
      var dotCircle = circles.length > 0 ? circles[circles.length - 1] : null;
      if (dotCircle) {
        var cx = dotCircle.getAttribute('cx');
        var cy = dotCircle.getAttribute('cy');
        if (cx !== null && cy !== null) {
          var hitCircle = document.createElementNS(SVG_NS, 'circle');
          hitCircle.setAttribute('cx', cx);
          hitCircle.setAttribute('cy', cy);
          hitCircle.setAttribute('r', '16');
          hitCircle.setAttribute('fill', 'transparent');
          hitCircle.setAttribute('class', 'ref-pin-hit');
          hitCircle.setAttribute('aria-hidden', 'true');
          pin.insertBefore(hitCircle, pin.firstChild);

          var pingCircle = document.createElementNS(SVG_NS, 'circle');
          pingCircle.setAttribute('cx', cx);
          pingCircle.setAttribute('cy', cy);
          pingCircle.setAttribute('r', '6.5');
          pingCircle.setAttribute('class', 'ref-pin-ping');
          pingCircle.setAttribute('aria-hidden', 'true');
          pin.appendChild(pingCircle);
        }
      }

      pinByCode[code] = pin;
    });

    // Index mobile buttons injected into <!--MOBILE_KEYS-->
    var mobileButtonsByCode = Object.create(null);
    var mobileButtons = mobileKeysWrap
      ? Array.prototype.slice.call(mobileKeysWrap.querySelectorAll('button[data-country]'))
      : [];

    mobileButtons.forEach(function (btn) {
      var code = normalizeCode(btn.getAttribute('data-country'));
      if (code) {
        btn.setAttribute('data-country', code);
        btn.setAttribute('aria-pressed', 'false');
        mobileButtonsByCode[code] = btn;
      }
    });

    // 4. Safe DOM builder for detail content (createElement + textContent only)
    function buildDetailFragment(info, includeCloseBtn) {
      var frag = document.createDocumentFragment();

      var head = document.createElement('div');
      head.className = 'ref-detail-head';

      var countryWrap = document.createElement('div');
      countryWrap.className = 'ref-detail-country';

      var pin = pinByCode[info.code];
      var flagCode = pin ? String(pin.getAttribute('data-flag') || '').trim() : '';

      if (/^[a-z]{2}$/.test(flagCode)) {
        var flagEl = document.createElement('img');
        flagEl.className = 'ref-detail-flag';
        flagEl.src = 'img/flags/' + flagCode + '.svg';
        flagEl.alt = '';
        flagEl.width = 24;
        flagEl.height = 18;
        countryWrap.appendChild(flagEl);
      } else {
        var codeEl = document.createElement('span');
        codeEl.className = 'ref-detail-code';
        codeEl.textContent = info.code;
        countryWrap.appendChild(codeEl);
      }

      var nameEl = document.createElement('h4');
      nameEl.className = 'ref-detail-name';
      nameEl.textContent = info.country;

      countryWrap.appendChild(nameEl);

      var metaWrap = document.createElement('div');
      metaWrap.className = 'ref-detail-head-meta';

      var countEl = document.createElement('span');
      countEl.className = 'ref-detail-count';
      var count = info.records.length;
      countEl.textContent = count === 1 ? '1 reference' : count + ' references';
      metaWrap.appendChild(countEl);

      if (includeCloseBtn) {
        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'ref-dock-close';
        closeBtn.setAttribute('aria-label', 'Close country details');
        closeBtn.textContent = '\u00D7';
        closeBtn.addEventListener('click', function () {
          clearAllSelection();
        });
        metaWrap.appendChild(closeBtn);
      }

      head.appendChild(countryWrap);
      head.appendChild(metaWrap);
      frag.appendChild(head);

      var list = document.createElement('div');
      list.className = 'ref-detail-list';

      info.records.forEach(function (rec) {
        var item = document.createElement('div');
        item.className = 'ref-detail-item';

        var topRow = document.createElement('div');
        topRow.className = 'ref-detail-item-top';

        var projectEl = document.createElement('span');
        projectEl.className = 'ref-detail-project';
        projectEl.textContent = rec.project;

        var yearEl = document.createElement('span');
        yearEl.className = 'ref-detail-year';
        yearEl.textContent = rec.shipped;

        topRow.appendChild(projectEl);
        topRow.appendChild(yearEl);
        item.appendChild(topRow);

        if (rec.buyer) {
          var buyerRow = document.createElement('div');
          buyerRow.className = 'ref-detail-buyer-row';

          var buyerLabel = document.createElement('span');
          buyerLabel.className = 'ref-detail-label';
          buyerLabel.textContent = 'Buyer';

          var buyerVal = document.createElement('span');
          buyerVal.className = 'ref-detail-buyer';
          buyerVal.textContent = rec.buyer;

          buyerRow.appendChild(buyerLabel);
          buyerRow.appendChild(buyerVal);
          item.appendChild(buyerRow);
        }

        if (rec.models && rec.models.length > 0) {
          var modelsRow = document.createElement('div');
          modelsRow.className = 'ref-detail-models';

          rec.models.forEach(function (model) {
            var pill = document.createElement('span');
            pill.className = 'ref-detail-model-pill';
            pill.textContent = model;
            modelsRow.appendChild(pill);
          });

          item.appendChild(modelsRow);
        }

        list.appendChild(item);
      });

      frag.appendChild(list);
      return frag;
    }

    // 5. Pin visual bounding box & collision-free popover placement
    function getPinStageBox(pin, stageRect) {
      var parts = pin.querySelectorAll('rect, polyline:not(.ref-pin-hit), circle:not(.ref-pin-hit):not(.ref-pin-ping)');
      var minLeft = Infinity;
      var minTop = Infinity;
      var maxRight = -Infinity;
      var maxBottom = -Infinity;

      Array.prototype.forEach.call(parts, function (el) {
        var r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) {
          return;
        }
        if (r.left < minLeft) minLeft = r.left;
        if (r.top < minTop) minTop = r.top;
        if (r.right > maxRight) maxRight = r.right;
        if (r.bottom > maxBottom) maxBottom = r.bottom;
      });

      if (!isFinite(minLeft)) {
        var fallback = pin.getBoundingClientRect();
        return {
          left: fallback.left - stageRect.left,
          top: fallback.top - stageRect.top,
          right: fallback.right - stageRect.left,
          bottom: fallback.bottom - stageRect.top
        };
      }

      return {
        left: minLeft - stageRect.left,
        top: minTop - stageRect.top,
        right: maxRight - stageRect.left,
        bottom: maxBottom - stageRect.top
      };
    }

    var NAV_TOP_HEIGHT = 48;
    var VP_TOP_SAFE = NAV_TOP_HEIGHT + 8;
    var VP_BOTTOM_SAFE = 12;
    var VP_SIDE_SAFE = 8;

    function intersectionArea(ax1, ay1, ax2, ay2, bx1, by1, bx2, by2) {
      var ox = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1));
      var oy = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1));
      return ox * oy;
    }

    function isPinInViewport(pinBox, stageRect, vpW, vpH) {
      var vpLeft = stageRect.left + pinBox.left;
      var vpRight = stageRect.left + pinBox.right;
      var vpTop = stageRect.top + pinBox.top;
      var vpBottom = stageRect.top + pinBox.bottom;
      return vpBottom > NAV_TOP_HEIGHT && vpTop < vpH && vpRight > 0 && vpLeft < vpW;
    }

    function positionPopover(code) {
      var pin = pinByCode[code];
      if (!pin) {
        return false;
      }

      var stageRect = stage.getBoundingClientRect();
      var stageW = stageRect.width;
      var stageH = stageRect.height;
      var popW = popover.offsetWidth || 332;
      var popH = popover.offsetHeight || 160;
      if (!stageW || !stageH) {
        return false;
      }

      var vpW = window.innerWidth || document.documentElement.clientWidth || stageW;
      var vpH = window.innerHeight || document.documentElement.clientHeight || stageH;
      var pinBox = getPinStageBox(pin, stageRect);

      if (!isPinInViewport(pinBox, stageRect, vpW, vpH)) {
        return false;
      }

      var pinCx = (pinBox.left + pinBox.right) * 0.5;
      var pinCy = (pinBox.top + pinBox.bottom) * 0.5;
      var gap = 14;
      var pad = 6;

      // Convert viewport safe boundaries (48px sticky nav + bottom/side margins) into stage coords
      var vpMinX = VP_SIDE_SAFE - stageRect.left;
      var vpMaxX = (vpW - VP_SIDE_SAFE - popW) - stageRect.left;
      var vpMinY = VP_TOP_SAFE - stageRect.top;
      var vpMaxY = (vpH - VP_BOTTOM_SAFE - popH) - stageRect.top;

      var minX = Math.max(4, vpMinX);
      var maxX = Math.min(stageW - popW - 4, vpMaxX);
      if (minX > maxX) {
        minX = vpMinX;
        maxX = Math.max(minX, vpMaxX);
      }

      var minY = vpMinY;
      var maxY = vpMaxY;
      if (minY > maxY) {
        maxY = minY;
      }

      // Intersection of viewport safe area and stageRect
      var visTop = Math.max(0, vpMinY);
      var visBottom = Math.min(stageH, (vpH - VP_BOTTOM_SAFE) - stageRect.top);

      function clampX(val) {
        return Math.min(maxX, Math.max(minX, val));
      }

      function clampY(val) {
        return Math.min(maxY, Math.max(minY, val));
      }

      var rawCandidates = [
        { side: 'right', x: pinBox.right + gap, y: pinCy - popH * 0.5 },
        { side: 'left', x: pinBox.left - gap - popW, y: pinCy - popH * 0.5 },
        { side: 'right', x: pinBox.right + gap, y: pinBox.top - 8 },
        { side: 'left', x: pinBox.left - gap - popW, y: pinBox.top - 8 },
        { side: 'right', x: pinBox.right + gap, y: pinBox.bottom - popH + 8 },
        { side: 'left', x: pinBox.left - gap - popW, y: pinBox.bottom - popH + 8 },
        { side: 'right', x: pinBox.right + gap, y: visTop + 4 },
        { side: 'left', x: pinBox.left - gap - popW, y: visTop + 4 },
        { side: 'right', x: pinBox.right + gap, y: visBottom - popH - 4 },
        { side: 'left', x: pinBox.left - gap - popW, y: visBottom - popH - 4 },
        { side: 'top', x: pinCx - popW * 0.5, y: pinBox.top - gap - popH },
        { side: 'top', x: pinBox.left, y: pinBox.top - gap - popH },
        { side: 'top', x: pinBox.right - popW, y: pinBox.top - gap - popH },
        { side: 'bottom', x: pinCx - popW * 0.5, y: pinBox.bottom + gap },
        { side: 'bottom', x: pinBox.left, y: pinBox.bottom + gap },
        { side: 'bottom', x: pinBox.right - popW, y: pinBox.bottom + gap }
      ];

      var best = null;
      var bestScore = Infinity;

      rawCandidates.forEach(function (cand) {
        var x = clampX(cand.x);
        var y = clampY(cand.y);

        // Penalize overlap with active country label + pin dot + leader
        var overlap = intersectionArea(
          x, y, x + popW, y + popH,
          pinBox.left - pad, pinBox.top - pad, pinBox.right + pad, pinBox.bottom + pad
        );

        var outStageTop = Math.max(0, -y);
        var outStageBottom = Math.max(0, (y + popH) - stageH);
        var outStage = outStageTop + outStageBottom;
        var stagePenalty = outStage <= 24 ? outStage * 18 : (24 * 18 + (outStage - 24) * 55);

        var outVpTop = Math.max(0, vpMinY - y);
        var outVpBottom = Math.max(0, (y + popH) - ((vpH - VP_BOTTOM_SAFE) - stageRect.top));
        var vpPenalty = (outVpTop + outVpBottom) * 5000;

        var shiftPenalty = Math.abs(x - cand.x) + Math.abs(y - cand.y);
        var dist = Math.hypot((x + popW * 0.5) - pinCx, (y + popH * 0.5) - pinCy);

        var score = (overlap > 0 ? 1e7 + overlap * 100 : 0) +
          vpPenalty +
          stagePenalty +
          shiftPenalty * 4 +
          dist * 0.05;

        if (score < bestScore) {
          bestScore = score;
          best = { x: Math.round(x), y: Math.round(y), side: cand.side };
        }
      });

      if (best) {
        popover.style.left = best.x + 'px';
        popover.style.top = best.y + 'px';
        popover.setAttribute('data-side', best.side);
        return true;
      }
      return false;
    }

    // 6. Central state synchronization
    var hoverCode = null;
    var tableHoverCode = null;
    var pinnedCode = null;
    var pinnedSource = null; // 'touch' | 'mobile-key' | 'keyboard' | 'mouse' | null
    var lastPointerType = 'mouse';
    var lastPointerDownAt = 0;
    var lastPointerDownPin = null;
    var hoverLeaveTimer = null;
    var renderedDetailCode = null;
    var resizeRaf = null;
    var scrollRaf = null;

    function cancelHoverLeave() {
      if (hoverLeaveTimer !== null) {
        window.clearTimeout(hoverLeaveTimer);
        hoverLeaveTimer = null;
      }
    }

    function revealMobileKeyHorizontally(code) {
      if (!mobileKeysWrap || !code || !isMobileView()) {
        return;
      }
      var btn = mobileButtonsByCode[code];
      if (!btn || mobileKeysWrap.scrollWidth <= mobileKeysWrap.clientWidth) {
        return;
      }
      var wrapRect = mobileKeysWrap.getBoundingClientRect();
      var btnRect = btn.getBoundingClientRect();
      if (btnRect.left >= wrapRect.left + 4 && btnRect.right <= wrapRect.right - 4) {
        return;
      }
      var delta = (btnRect.left + btnRect.width * 0.5) - (wrapRect.left + wrapRect.width * 0.5);
      var maxScroll = mobileKeysWrap.scrollWidth - mobileKeysWrap.clientWidth;
      var target = Math.max(0, Math.min(maxScroll, mobileKeysWrap.scrollLeft + delta));
      if (typeof mobileKeysWrap.scrollTo === 'function') {
        mobileKeysWrap.scrollTo({ left: target, behavior: 'smooth' });
      } else {
        mobileKeysWrap.scrollLeft = target;
      }
    }

    function syncUI() {
      var detailCode = hoverCode || pinnedCode;
      var highlightCode = detailCode || tableHoverCode;

      if (highlightCode) {
        stage.classList.add('has-active');
      } else {
        stage.classList.remove('has-active');
      }

      pins.forEach(function (pin) {
        var code = pin.getAttribute('data-country');
        var active = code === highlightCode;
        var expanded = code === detailCode;
        pin.classList.toggle('is-active', active);
        pin.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      });

      exportRows.forEach(function (tr) {
        var code = tr.getAttribute('data-country');
        tr.classList.toggle('is-active', code === highlightCode);
      });

      mobileButtons.forEach(function (btn) {
        var code = btn.getAttribute('data-country');
        var active = code === highlightCode;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      var info = detailCode ? countryMap[detailCode] : null;
      if (!info) {
        renderedDetailCode = null;
        popover.classList.remove('is-open');
        popover.setAttribute('aria-hidden', 'true');
        dock.classList.remove('is-open');
        dock.setAttribute('aria-hidden', 'true');
        return;
      }

      var mobile = isMobileView();
      if (mobile) {
        popover.classList.remove('is-open');
        popover.setAttribute('aria-hidden', 'true');

        if (renderedDetailCode !== detailCode || dock.childElementCount === 0) {
          dock.replaceChildren(buildDetailFragment(info, true));
          renderedDetailCode = detailCode;
        }
        dock.classList.add('is-open');
        dock.setAttribute('aria-hidden', 'false');
        if (pinnedSource !== 'mobile-key') {
          revealMobileKeyHorizontally(detailCode);
        }
      } else {
        dock.classList.remove('is-open');
        dock.setAttribute('aria-hidden', 'true');

        if (renderedDetailCode !== detailCode || popover.childElementCount === 0) {
          popover.replaceChildren(buildDetailFragment(info, false));
          renderedDetailCode = detailCode;
        }
        var visible = positionPopover(detailCode);
        if (visible) {
          popover.classList.add('is-open');
          popover.setAttribute('aria-hidden', 'false');
        } else {
          popover.classList.remove('is-open');
          popover.setAttribute('aria-hidden', 'true');
        }
      }
    }

    function clearAllSelection() {
      cancelHoverLeave();
      hoverCode = null;
      tableHoverCode = null;
      pinnedCode = null;
      pinnedSource = null;
      syncUI();
    }

    // 7. Pointer, Click, Keyboard, and Table Listeners (no duplicate touch pointer+click)
    root.addEventListener('pointerdown', function (e) {
      if (e.pointerType) {
        lastPointerType = e.pointerType;
      }
      lastPointerDownAt = Date.now();
      lastPointerDownPin = e.target && e.target.closest ? e.target.closest('.map-pin') : null;
    });

    pins.forEach(function (pin) {
      var code = pin.getAttribute('data-country');

      pin.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') {
          return;
        }
        cancelHoverLeave();
        tableHoverCode = null;
        if (pinnedSource === 'mouse' || pinnedSource === 'keyboard') {
          pinnedCode = null;
          pinnedSource = null;
        }
        if (hoverCode !== code) {
          hoverCode = code;
          syncUI();
        }
      });

      pin.addEventListener('pointerleave', function (e) {
        if (e.pointerType !== 'mouse') {
          return;
        }
        cancelHoverLeave();
        hoverLeaveTimer = window.setTimeout(function () {
          hoverLeaveTimer = null;
          if (hoverCode === code) {
            hoverCode = null;
            syncUI();
          }
        }, 75);
      });

      pin.addEventListener('focusin', function () {
        // Skip focusin immediately following pointerdown so click/tap toggle stays deterministic
        if (lastPointerDownPin === pin && (Date.now() - lastPointerDownAt) < 400) {
          return;
        }
        cancelHoverLeave();
        hoverCode = null;
        tableHoverCode = null;
        pinnedCode = code;
        pinnedSource = 'keyboard';
        syncUI();
      });

      pin.addEventListener('click', function (e) {
        e.stopPropagation();
        cancelHoverLeave();
        if (lastPointerType === 'touch' || isMobileView()) {
          if (pinnedCode === code) {
            pinnedCode = null;
            pinnedSource = null;
          } else {
            pinnedCode = code;
            pinnedSource = 'touch';
          }
        } else {
          pinnedCode = code;
          pinnedSource = 'mouse';
        }
        syncUI();
      });

      pin.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (pinnedCode === code) {
            pinnedCode = null;
            pinnedSource = null;
          } else {
            pinnedCode = code;
            pinnedSource = 'keyboard';
          }
          syncUI();
        }
      });
    });

    stage.addEventListener('pointerleave', function (e) {
      if (e.pointerType !== 'mouse') {
        return;
      }
      cancelHoverLeave();
      hoverCode = null;
      if (pinnedSource === 'mouse') {
        pinnedCode = null;
        pinnedSource = null;
      }
      syncUI();
    });

    // Tapping empty ocean on SVG clears active touch/mouse selection
    svg.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('.map-pin')) {
        return;
      }
      if (pinnedCode !== null || hoverCode !== null) {
        clearAllSelection();
      }
    });

    // Mobile country index buttons
    mobileButtons.forEach(function (btn) {
      var code = btn.getAttribute('data-country');
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        cancelHoverLeave();
        hoverCode = null;
        tableHoverCode = null;
        if (pinnedCode === code) {
          pinnedCode = null;
          pinnedSource = null;
        } else {
          pinnedCode = code;
          pinnedSource = 'mobile-key';
        }
        syncUI();
      });
    });

    // Table row hover highlights matching pin and sibling rows without moving viewport
    exportBody.addEventListener('pointerover', function (e) {
      if (e.pointerType !== 'mouse') {
        return;
      }
      var tr = e.target && e.target.closest ? e.target.closest('tr[data-country]') : null;
      var code = tr ? tr.getAttribute('data-country') : null;
      if (code) {
        cancelHoverLeave();
        if (hoverCode !== null) {
          hoverCode = null;
        }
        if (pinnedSource === 'mouse' || pinnedSource === 'keyboard') {
          pinnedCode = null;
          pinnedSource = null;
        }
      }
      if (code !== tableHoverCode) {
        tableHoverCode = code;
        syncUI();
      }
    });

    exportBody.addEventListener('pointerleave', function (e) {
      if (e.pointerType !== 'mouse') {
        return;
      }
      if (tableHoverCode !== null) {
        tableHoverCode = null;
        syncUI();
      }
    });

    // Escape closes active details (never hijacks unrelated global keys)
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && (hoverCode !== null || pinnedCode !== null)) {
        clearAllSelection();
      }
    });

    // Outside click/tap closes active touch/mouse selection without stopping external clicks
    document.addEventListener('pointerdown', function (e) {
      if ((pinnedCode !== null || hoverCode !== null) && !root.contains(e.target)) {
        clearAllSelection();
      }
    });

    // Clear keyboard-pinned detail when focus leaves #project-references
    root.addEventListener('focusout', function (e) {
      if (pinnedSource === 'keyboard' && (!e.relatedTarget || !root.contains(e.relatedTarget))) {
        clearAllSelection();
      }
    });

    // Throttled scroll repositioning; hide floating card if active marker scrolls completely out of view
    function handleScroll() {
      if (scrollRaf !== null) {
        return;
      }
      scrollRaf = window.requestAnimationFrame(function () {
        scrollRaf = null;
        if (isMobileView()) {
          return;
        }
        var detailCode = hoverCode || pinnedCode;
        if (!detailCode) {
          return;
        }
        var visible = positionPopover(detailCode);
        if (visible) {
          if (!popover.classList.contains('is-open')) {
            syncUI();
          }
        } else {
          popover.classList.remove('is-open');
          popover.setAttribute('aria-hidden', 'true');
          if (hoverCode) {
            hoverCode = null;
            syncUI();
          }
        }
      });
    }

    window.addEventListener('scroll', handleScroll, { passive: true });

    // Keep popover anchored cleanly and touch hint synced on viewport resize
    function handleResize() {
      if (resizeRaf !== null) {
        return;
      }
      resizeRaf = window.requestAnimationFrame(function () {
        resizeRaf = null;
        syncHintText();
        if (hoverCode || pinnedCode) {
          renderedDetailCode = null;
          syncUI();
        }
      });
    }

    window.addEventListener('resize', handleResize);
    if (MOBILE_MQ && MOBILE_MQ.addEventListener) {
      MOBILE_MQ.addEventListener('change', handleResize);
    }

    // 8. One-shot entrance animation when entering viewport
    function cleanupLeaderAnim() {
      pins.forEach(function (pin) {
        var leader = pin.querySelector('polyline.ref-leader-anim');
        if (leader) {
          leader.classList.remove('ref-leader-anim');
          leader.style.strokeDasharray = '';
          leader.style.removeProperty('--ref-leader-len');
        }
      });
    }

    function markEntered() {
      root.classList.add('is-entered');
      if (REDUCED_MQ && REDUCED_MQ.matches) {
        cleanupLeaderAnim();
        return;
      }
      window.setTimeout(cleanupLeaderAnim, 1100);
    }

    if (REDUCED_MQ && REDUCED_MQ.addEventListener) {
      REDUCED_MQ.addEventListener('change', function (e) {
        if (e.matches) {
          cleanupLeaderAnim();
          root.classList.add('is-entered');
        }
      });
    }

    if (REDUCED_MQ && REDUCED_MQ.matches) {
      cleanupLeaderAnim();
      root.classList.add('is-entered');
    } else if ('IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            markEntered();
            observer.disconnect();
          }
        });
      }, { threshold: 0.14 });
      observer.observe(root);
    } else {
      markEntered();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initProjectReferences, { once: true });
  } else {
    initProjectReferences();
  }
})();
