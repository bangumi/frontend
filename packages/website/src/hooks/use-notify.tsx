import type { PropsWithChildren } from 'react';
import React, { useEffect, useState } from 'react';

import { useUser } from '@bangumi/website/hooks/use-user.tsx';

const RECONNECT_STABLE_MS = 10_000;
const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 10 * 60 * 1000;

interface NoticeContextType {
  noticeCount: number;
}

const NoticeContext = React.createContext<NoticeContextType>(null!);

export const NoticeProvider: React.FC<PropsWithChildren> = ({ children }) => {
  const { user } = useUser();
  const [noticeCount, setNoticeCount] = useState(0);

  useEffect(() => {
    if (!user) {
      return;
    }

    const onNotify = (event: MessageEvent<string>) => {
      const { count } = JSON.parse(event.data) as { count: number };
      setNoticeCount(count);
    };

    let source: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    let openedAt = 0;
    let disposed = false;

    const connect = () => {
      openedAt = 0;
      const current = new EventSource('/p1/notify/events');
      source = current;

      current.addEventListener('open', () => {
        openedAt = Date.now();
      });

      current.addEventListener('notify', onNotify);

      current.addEventListener('error', () => {
        const lifetime = openedAt ? Date.now() - openedAt : 0;
        current.close();
        if (disposed) {
          return;
        }

        // 连接稳定存活过说明服务端是健康的，立刻重连；否则按指数退避，避免服务端故障时反复冲击
        if (lifetime >= RECONNECT_STABLE_MS) {
          attempts = 0;
          reconnectTimer = setTimeout(connect, 0);
          return;
        }

        attempts++;
        const delay = Math.min(RECONNECT_BASE_MS * 2 ** (attempts - 1), RECONNECT_MAX_MS);
        reconnectTimer = setTimeout(connect, delay + Math.random() * 1000);
      });
    };

    connect();

    return () => {
      disposed = true;
      clearTimeout(reconnectTimer);
      source?.close();
    };
  }, [user]);

  const value: NoticeContextType = {
    noticeCount,
  };

  return <NoticeContext.Provider value={value}> {children} </NoticeContext.Provider>;
};

export function useNotify(): NoticeContextType {
  return React.useContext(NoticeContext) ?? { noticeCount: 0 };
}
