// The demo on the page: a sample chat and a copy of the popup. The buttons build real files
// from the sample, in the page. Nothing is sent anywhere.
(function () {
  'use strict';
  var turns = [
    { who: 'You', text: 'Can you help me plan a weekend in Lisbon?' },
    { who: 'ChatGPT', text: 'Here is a relaxed plan for two days. On Saturday you explore Alfama and visit a viewpoint. On Sunday you walk along the river in Belém.' }
  ];
  // the small chart in the answer: Markdown and text keep it as a table, the web page as bars
  var chart = { title: 'How the weekend is split', rows: [['Alfama', 45], ['Belém', 35], ['Viewpoints', 20]] };
  function chartMd() {
    return '**' + chart.title + '**\n\n| Part | Share |\n| --- | --- |\n' + chart.rows.map(function (r) { return '| ' + r[0] + ' | ' + r[1] + '% |'; }).join('\n');
  }
  function chartTxt() {
    return chart.title + '\n' + chart.rows.map(function (r) { return r[0] + ': ' + r[1] + '%'; }).join('\n');
  }
  var title = 'Plan a weekend in Lisbon';
  var note = 'This is a sample chat from the Chatmule demo.';
  var status = document.getElementById('demoStatus');

  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function markdown() {
    return '# ' + title + '\n\n*' + note + '*\n\n---\n\n' + turns.map(function (t) { return '## ' + t.who + '\n\n' + t.text; }).join('\n\n---\n\n') + '\n\n' + chartMd() + '\n';
  }
  function text() {
    return title + '\n' + note + '\n\n' + turns.map(function (t) { return t.who + ':\n' + t.text; }).join('\n\n') + '\n\n' + chartTxt() + '\n';
  }
  function json() {
    return JSON.stringify({ title: title, note: note, turns: turns.map(function (t) { return { role: t.who, text: t.text }; }), chart: chart }, null, 2) + '\n';
  }
  // The chat window shows what the chat becomes: the file under its own name, or the note in a vault.
  var win = document.getElementById('chatwin');
  var winName = document.getElementById('winName');
  var fileText = document.getElementById('fileText');
  function turnInto(kind, name, data) {
    function show() {
      if (data != null) fileText.textContent = data;
      winName.textContent = name;
      win.classList.remove('leaving', 'packed', 'vaulted', 'webbed');
      win.classList.add(kind, 'arriving');
      // a short wait, so the browser draws the start of the move before it ends
      setTimeout(function () { win.classList.remove('arriving'); }, 40);
    }
    win.classList.add('leaving');
    setTimeout(show, 200);
  }
  function exported(data, name) {
    turnInto('packed', name, data);
    status.textContent = 'The demo shows ' + name + '.';
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-back]'), function (b) {
    b.addEventListener('click', function () {
      win.classList.remove('packed', 'vaulted', 'webbed', 'leaving', 'arriving');
      winName.textContent = 'A sample chat';
      status.textContent = 'Chatmule found 2 messages.';
    });
  });

  var actions = {
    md: function () { exported(markdown(), 'plan-a-weekend-in-lisbon.md'); },
    txt: function () { exported(text(), 'plan-a-weekend-in-lisbon.txt'); },
    json: function () { exported(json(), 'plan-a-weekend-in-lisbon.json'); },
    html: function () { turnInto('webbed', 'plan-a-weekend-in-lisbon.html'); status.textContent = 'The demo shows plan-a-weekend-in-lisbon.html.'; },
    pdf: function () { turnInto('webbed', 'plan-a-weekend-in-lisbon.pdf'); status.textContent = 'The demo shows the PDF. The extension makes it through the print dialog.'; },
    obsidian: function () {
      // the button itself answers: its text changes for a moment, then goes back
      var label = document.getElementById('obLabel');
      turnInto('vaulted', 'Obsidian: Plan a weekend in Lisbon');
      status.textContent = 'The demo shows the note in a vault.';
      if (label.dataset.busy) return;
      label.dataset.busy = '1';
      function say(text, then) {
        label.classList.add('swap');
        setTimeout(function () { label.textContent = text; label.classList.remove('swap'); if (then) then(); }, 170);
      }
      say('Saved to Obsidian (demo)', function () {
        setTimeout(function () { say('Save to Obsidian', function () { delete label.dataset.busy; }); }, 2200);
      });
    },
    copy: function () {
      if (!navigator.clipboard) { status.textContent = 'Your browser did not allow copying.'; return; }
      navigator.clipboard.writeText(markdown()).then(
        function () { turnInto('packed', 'Copied Markdown', markdown()); status.textContent = 'The demo copied the Markdown to your clipboard.'; },
        function () { status.textContent = 'Your browser did not allow copying.'; });
    }
  };
  // The sample card fills in when it scrolls into view. Without the observer it is simply shown.
  var card = document.querySelector('.matrix');
  if (card && 'IntersectionObserver' in window) {
    card.classList.add('wait');
    new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { card.classList.remove('wait'); obs.disconnect(); }
      });
    }, { threshold: 0.45 }).observe(card);
  }

  // ?demo=md (or txt, json, html, pdf, obsidian) opens the page with that export already shown
  var first = /[?&]demo=(\w+)/.exec(location.search);
  if (first && actions[first[1]] && first[1] !== 'copy') setTimeout(actions[first[1]], 300);

  document.querySelector('.pop').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-demo]');
    if (b && actions[b.getAttribute('data-demo')]) actions[b.getAttribute('data-demo')]();
  });
})();

// On a phone, the install button hands the store link to the phone's share sheet (AirDrop,
// Messages, Notes), or copies it where there is no share sheet. Without JavaScript it opens a mail.
(function () {
  'use strict';
  var STORE = 'https://chromewebstore.google.com/detail/chatmule-ai-chat-exporter/gdgocnecejkoclkhnneojbdheoebjljn';
  Array.prototype.forEach.call(document.querySelectorAll('[data-send]'), function (a) {
    var box = a.closest('.on-phone').querySelector('[data-sent]');
    a.addEventListener('click', function (e) {
      if (navigator.share) {
        e.preventDefault();
        navigator.share({ title: 'Chatmule', url: STORE }).then(function () {
          box.textContent = 'Open the link in Chrome or Brave on your computer, then click Add to Chrome.';
        }, function () {});
      } else if (navigator.clipboard && window.isSecureContext) {
        e.preventDefault();
        navigator.clipboard.writeText(STORE).then(function () {
          box.textContent = 'The link is copied. Paste the link in a note or a message to yourself, then open the link in Chrome or Brave on your computer.';
        }, function () { location.href = a.href; });
      }
    });
  });
})();
