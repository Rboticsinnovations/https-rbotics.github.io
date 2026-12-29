import { useEffect } from 'react';

/** Run `task` now and then every `ms`, pausing while the browser tab is hidden. */
export const usePolling = (task: () => Promise<unknown>, ms: number, enabled = true) => {
    useEffect(() => {
        if (!enabled) return;
        const run = () => { if (!document.hidden) task().catch(() => { /* try again next time */ }); };
        run();
        const timer = window.setInterval(run, ms);
        document.addEventListener('visibilitychange', run);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', run);
        };
    }, [task, ms, enabled]);
};
