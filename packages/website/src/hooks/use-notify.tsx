import type { PropsWithChildren } from 'react';
import React, { useEffect, useState } from 'react';

import { useUser } from '@bangumi/website/hooks/use-user.tsx';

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

    const source = new EventSource('/p1/notify/events');

    const onNotify = (event: MessageEvent<string>) => {
      const { count } = JSON.parse(event.data) as { count: number };
      setNoticeCount(count);
    };

    source.addEventListener('notify', onNotify);

    return () => {
      source.removeEventListener('notify', onNotify);
      source.close();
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
