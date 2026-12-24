'use client';

/** 소개 페이지의 움직임: 등장 · 장면 진행 · 글자 치기. 더비서 랜딩의 방식을 그대로 따른다 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 화면에 들어올 때 한 번 떠오른다 */
export function Reveal({ children, className = '', delay = 0, as = 'div' }: { children: ReactNode; className?: string; delay?: number; as?: 'div' | 'p' | 'span' | 'h2' | 'h3' }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        el.dataset.in = '1';
        io.disconnect();
      },
      { threshold: 0.1, rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const T = as as 'div';
  return (
    <T ref={ref as Ref<HTMLDivElement>} className={`in-rv ${className}`} style={{ '--d': `${delay}ms` } as CSSProperties}>
      {children}
    </T>
  );
}

/**
 * 장면 진행기. times[i] = i번째 장면이 머무는 시간(ms). 화면에 보일 때만 돌고 끝나면 처음으로 돌아간다.
 * 움직임 줄이기 설정이면 결과가 다 보이는 rest 장면에 멈춰 있다.
 */
export function useScene(times: number[], rest: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(rest);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || still()) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setStep(0);
        setOn(e.isIntersecting);
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!on) return;
    const id = window.setTimeout(() => setStep((s) => (s + 1) % times.length), times[step]);
    return () => window.clearTimeout(id);
  }, [on, step, times]);
  return { ref, step };
}

/** on 인 동안 한 글자씩 친다 */
export function useTyped(text: string, on: boolean, done: boolean, speed = 28) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => setN((v) => Math.min(text.length, v + 1)), speed);
    return () => {
      window.clearInterval(id);
      setN(0);
    };
  }, [on, text, speed]);
  return done ? text : on ? text.slice(0, n) : '';
}
