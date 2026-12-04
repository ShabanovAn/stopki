import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { DecisiveSignal, JobCard as JobCardData } from '@stopki/shared';
import { JobCardBody } from './JobCard';

interface SwipeCardProps {
  job: JobCardData;
  flyDirection: DecisiveSignal | null;
  onDecide: (kind: DecisiveSignal) => void;
  onOpen: () => void;
}

const SWIPE_DISTANCE = 90;

export function SwipeCard({ job, flyDirection, onDecide, onOpen }: SwipeCardProps) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-260, 0, 260], [-16, 0, 16]);
  const saveOpacity = useTransform(x, [20, 120], [0, 1]);
  const skipOpacity = useTransform(x, [-120, -20], [1, 0]);
  const reduceMotion = useReducedMotion();
  const decided = useRef(false);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const [leaving, setLeaving] = useState(false);

  const fly = useCallback(
    (kind: DecisiveSignal) => {
      if (decided.current) {
        return;
      }
      decided.current = true;
      setLeaving(true);

      if (reduceMotion) {
        onDecide(kind);
        return;
      }

      void animate(x, kind === 'save' ? 560 : -560, { duration: 0.22, ease: 'easeOut' }).then(() =>
        onDecide(kind),
      );
    },
    [x, onDecide, reduceMotion],
  );

  useEffect(() => {
    if (flyDirection) {
      fly(flyDirection);
    }
  }, [flyDirection, fly]);

  return (
    <motion.article
      drag={leaving ? false : 'x'}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.6}
      style={{ x, rotate }}
      onDragEnd={(_, info) => {
        if (info.offset.x > SWIPE_DISTANCE) {
          fly('save');
        } else if (info.offset.x < -SWIPE_DISTANCE) {
          fly('skip');
        } else {
          void animate(x, 0, { type: 'spring', stiffness: 320, damping: 28 });
        }
      }}
      onPointerDown={(event) => {
        pointerStart.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerUp={(event) => {
        const start = pointerStart.current;
        pointerStart.current = null;
        if (!start || leaving) {
          return;
        }
        const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y);
        if (distance < 10) {
          onOpen();
        }
      }}
      className="relative z-10 touch-pan-y select-none"
      data-testid="swipe-card"
    >
      <motion.span
        aria-hidden="true"
        style={{ opacity: saveOpacity }}
        className="pointer-events-none absolute right-5 top-6 z-20 -rotate-12 rounded-lg border-2 border-emerald px-3 py-1 text-[14px] font-bold tracking-wider text-emerald"
      >
        СОХРАНИТЬ
      </motion.span>
      <motion.span
        aria-hidden="true"
        style={{ opacity: skipOpacity }}
        className="pointer-events-none absolute left-5 top-6 z-20 rotate-12 rounded-lg border-2 border-danger px-3 py-1 text-[14px] font-bold tracking-wider text-danger"
      >
        ПРОПУСТИТЬ
      </motion.span>

      <JobCardBody job={job} />
    </motion.article>
  );
}
