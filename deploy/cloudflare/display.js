// Packaged only for reviewed placements. The publisher tag never runs in the app.
(() => {
  const placements = /*DISPLAY_SIZES*/[];
  if (!placements.length || location.origin !== 'https://math-flow.pages.dev') return;
  if (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1') return;
  window.aiFlowDisplayEnabled = placements.some(name => name.startsWith('teacher/'));
  customElements.define('aiflow-display', class extends HTMLElement {
    connectedCallback() {
      this.style.display = 'block';
      this.resize = new ResizeObserver(() => this.update());
      this.resize.observe(this);
      this.visibility = new IntersectionObserver(([entry]) => {
        if (!this.isConnected) return;
        this.visible = entry.isIntersecting;
        this.update();
      });
      this.visibility.observe(this);
    }
    disconnectedCallback() {
      this.resize.disconnect();
      this.visibility.disconnect();
      this.visible = false;
      this.clear();
    }
    clear() {
      clearTimeout(this.timeout);
      window.removeEventListener('message', this.ready);
      this.replaceChildren();
      this.unit = '';
      this.size('');
    }
    size(value) {
      if (this.dataset.size === value) return;
      this.dataset.size = value;
      this.dispatchEvent(new Event('display-size'));
    }
    update() {
      if (!this.visible || !this.isConnected) return;
      const role = this.getAttribute('audience');
      const size = ['728x90','320x50'].find(s =>
        placements.includes(role + '/' + s) && this.clientWidth >= Number(s.split('x')[0]));
      if (this.unit === size) return;
      this.clear();
      if (!size) return;
      this.unit = size;
      const frame = document.createElement('iframe');
      frame.title = '광고 · Adsterra';
      frame.setAttribute('sandbox','allow-scripts');
      frame.referrerPolicy = 'no-referrer';
      // Browsers supporting credentialless use an ephemeral storage context.
      frame.setAttribute('credentialless','');
      [frame.width,frame.height] = size.split('x');
      frame.style.cssText = 'display:block;border:0;margin:auto';
      const container = document.createElement('div');
      container.hidden = true;
      const label = document.createElement('div');
      label.textContent = '광고';
      label.style.cssText = 'font:12px/26px system-ui;text-align:center;color:#525866';
      container.append(label,frame);
      this.ready = event => {
        if (!frame.isConnected || event.source !== frame.contentWindow ||
            event.origin !== 'null' || event.data !== 'aiflow-display-loaded') return;
        window.removeEventListener('message',this.ready);
        clearTimeout(this.timeout);
        container.hidden = false;
        this.size(size);
      };
      window.addEventListener('message',this.ready);
      this.timeout = setTimeout(() => {
        window.removeEventListener('message',this.ready);
        container.remove();
      }, 12000);
      frame.src = '/backend/display/' + role + '/' + size;
      this.append(container);
    }
  });
})();
