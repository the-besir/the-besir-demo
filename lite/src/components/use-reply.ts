'use client';

/** 답글 하나를 쓰고 보내는 일. 리뷰함의 어느 모양에서나 같이 쓴다 */
import { CHANNELS, type AiJobState, type InboxItem } from '@lite/shared';
import { useToast } from '@lite/ui';
import { useEffect, useState } from 'react';
import { api, waitJob } from '@/lib/api';
import { invalidate } from '@/lib/query';

export function useReply(item: InboxItem, onDone?: () => void) {
  const toast = useToast();
  const [drafts, setDrafts] = useState(item.drafts);
  const [pick, setPick] = useState(0);
  const [text, setText] = useState(item.drafts[0] ?? '');
  const [edited, setEdited] = useState(false);
  const [sending, setSending] = useState(false);
  const [redrafting, setRedrafting] = useState(false);

  // 초안이 뒤늦게 도착하면 채운다. 고치던 글은 건드리지 않는다
  const incoming = item.drafts.join('\n');
  useEffect(() => {
    if (edited) return;
    setDrafts(item.drafts);
    setPick(0);
    setText(item.drafts[0] ?? '');
  }, [incoming]); // eslint-disable-line react-hooks/exhaustive-deps

  const limit = CHANNELS[item.channel].reply ?? { min: 1, max: 1000 };
  const len = text.trim().length;
  const tooShort = len < limit.min;
  const tooLong = len > limit.max;

  function choose(i: number) {
    if (i === pick && !edited) return;
    if (edited && !confirm('고친 내용이 사라져요. 이 초안으로 바꿀까요?')) return;
    setPick(i);
    setText(drafts[i]);
    setEdited(false);
  }

  function write(v: string) {
    setText(v);
    setEdited(v !== drafts[pick]);
  }

  async function send() {
    setSending(true);
    try {
      await api.reply(item.id, text.trim());
      toast(CHANNELS[item.channel].via === 'mac' ? `등록을 맡겼어요. 1~2분 안에 ${CHANNELS[item.channel].short}에 올라가요` : '답글을 등록했어요', { tone: 'ok' });
      invalidate(`inbox:${item.storeId}`);
      invalidate(`home:${item.storeId}`);
      onDone?.();
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setSending(false);
    }
  }

  async function redraft(hint?: string) {
    setRedrafting(true);
    try {
      const first = await api.redraft(item.id, hint || undefined);
      const r = await waitJob(first as AiJobState<string[]>);
      if (r.status === 'done' && r.result) {
        setDrafts(r.result);
        setPick(0);
        setText(r.result[0]);
        setEdited(false);
        invalidate(`inbox:${item.storeId}`);
        return true;
      }
      toast('답글이 밀려 있어요. 준비되면 알려 드릴게요');
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setRedrafting(false);
    }
    return false;
  }

  return {
    drafts,
    pick,
    choose,
    text,
    write,
    edited,
    send,
    sending,
    redraft,
    redrafting,
    len,
    limit,
    tooShort,
    tooLong,
    waiting: redrafting || item.reply.status === 'drafting' || (drafts.length === 0 && !text),
    canSend: !tooShort && !tooLong && !redrafting,
    done: item.reply.status === 'posted' || item.reply.status === 'queued',
  };
}

export type Reply = ReturnType<typeof useReply>;
