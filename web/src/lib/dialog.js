// Keyboard containment and focus restoration for modal interactions.
const activeDialogs = [];
const selectors = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const visible = element => element.getClientRects().length > 0 && !element.closest('[hidden],[inert]');
export const dialogFocus = {
  mounted(el, binding) {
    const previous = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const state = { el, previous, previousOverflow };
    activeDialogs.push(state);
    document.body.style.overflow = 'hidden';
    el.setAttribute('tabindex','-1');
    const focusable = () => [...el.querySelectorAll(selectors)].filter(visible);
    state.onKeydown = event => {
      if (activeDialogs.at(-1) !== state) return;
      if (event.key === 'Escape' && typeof binding.value === 'function') {
        event.preventDefault(); event.stopPropagation(); binding.value(); return;
      }
      if (event.key !== 'Tab') return;
      const list = focusable(), first = list[0], last = list.at(-1);
      if (!first) { event.preventDefault(); el.focus(); return; }
      if (event.shiftKey && (document.activeElement === first || !el.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !el.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', state.onKeydown, true);
    requestAnimationFrame(() => {
      if (!el.isConnected) return;
      const field = el.querySelector('input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), textarea, select');
      (field && visible(field) ? field : focusable()[0] || el).focus({ preventScroll:true });
    });
    el.__dialogFocusState = state;
  },
  unmounted(el) {
    const state = el.__dialogFocusState;
    if (!state) return;
    document.removeEventListener('keydown',state.onKeydown,true);
    const index = activeDialogs.indexOf(state);
    if (index !== -1) activeDialogs.splice(index,1);
    if (!activeDialogs.length) document.body.style.overflow = state.previousOverflow;
    if (state.previous?.isConnected && visible(state.previous)) state.previous.focus({preventScroll:true});
  }
};
