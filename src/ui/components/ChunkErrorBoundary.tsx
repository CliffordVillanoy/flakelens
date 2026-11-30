import { Component, type ReactNode } from 'react';
import { t } from '../copy';
import { reload } from '../lib/reload';
import { primaryButton } from './buttons';

// A screen is its own file. After a new deploy an old tab can ask for a file that no longer exists: the import fails and, with no
// boundary, React drops the whole page. This shows the new-version message with a Reload button in its place (DEV-46 review).
// `resetKey` (the route) clears a failure when the person goes somewhere else, without remounting what works (that would lose focus).
export class ChunkErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { failed: boolean; key?: string }> {
  state: { failed: boolean; key?: string } = { failed: false, key: this.props.resetKey };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  static getDerivedStateFromProps(props: { resetKey?: string }, state: { failed: boolean; key?: string }) {
    return props.resetKey !== state.key ? { failed: false, key: props.resetKey } : null;
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mx-auto flex max-w-[720px] flex-wrap items-center gap-3 p-6 text-sm">
        <span className="min-w-0 flex-1">{t('pwa.update')}</span>
        <button type="button" className={`${primaryButton} h-9 text-sm`} onClick={() => reload.now()}>
          {t('pwa.updateAction')}
        </button>
      </div>
    );
  }
}
