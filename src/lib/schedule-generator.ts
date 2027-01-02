import {
  diffDaysBetweenKeys,
  getWeekDateKeys,
  toDateKey,
} from "@/lib/date-utils";
import {
  DIFFICULTY_WEIGHTS,
  type ReviewItem,
  type StudyBlock,
  type StudyBlockType,
  type Subject,
  type UserProfile,
} from "@/lib/storage/types";

export interface ScheduleGenerationInput {
  profile: UserProfile;
  subjects: Subject[];
  existingBlocks: StudyBlock[];
  reviews: ReviewItem[];
  referenceDate?: Date;
}

export interface ScheduleGenerationResult {
  blocks: StudyBlock[];
  generatedCount: number;
  preservedCompletedCount: number;
}

const BLOCK_TYPE_CYCLE: StudyBlockType[] = ["teoria", "questoes", "revisao"];

function createBlockId(prefix: string, idx: number): string {
  return `${prefix}-${idx}-${Date.now().toString(36).slice(-4)}`;
}

/**
 * Computes effective subject weight:
 * muito_facil: 1, facil: 2, medio: 3, dificil: 4, muito_dificil: 5
 * + automatic +2 bonus if the subject has an exam/simulado within the next 7 days.
 */
export function computeSubjectEffectiveWeight(
  subject: Subject,
  todayKey: string
): {
  baseWeight: number;
  examBonus: number;
  totalWeight: number;
  hasUpcomingExam: boolean;
} {
  const baseWeight = DIFFICULTY_WEIGHTS[subject.difficulty] ?? 3;
  const hasUpcomingExam = subject.exams.some((exam) => {
    const delta = diffDaysBetweenKeys(todayKey, exam.date);
    return delta >= 0 && delta <= 7;
  });
  const examBonus = hasUpcomingExam ? 2 : 0;
  return {
    baseWeight,
    examBonus,
    totalWeight: baseWeight + examBonus,
    hasUpcomingExam,
  };
}

function splitMinutesIntoSlots(totalMinutes: number): number[] {
  const slots: number[] = [];
  let remaining = Math.max(0, Math.round(totalMinutes));
  while (remaining >= 30) {
    if (remaining >= 90) {
      slots.push(60);
      remaining -= 60;
    } else if (remaining === 75) {
      slots.push(45);
      slots.push(30);
      remaining = 0;
    } else if (remaining >= 60) {
      slots.push(60);
      remaining -= 60;
    } else if (remaining >= 45) {
      slots.push(45);
      remaining -= 45;
    } else {
      slots.push(30);
      remaining -= 30;
    }
  }
  return slots;
}

/**
 * Automatic weekly study schedule engine.
 * - Always preserves 100% of already completed blocks.
 * - Allocates proportionally more study hours to harder subjects
 *   (Muito Dificil > Dificil > Medio > Facil > Muito Facil, +2 exam bonus <= 7d).
 * - Automatically injects due 1/7/30-day spaced reviews into free slots.
 * - Interleaves subjects and alternates Teoria -> Questoes -> Revisao.
 */
export function generateWeeklySchedule(
  input: ScheduleGenerationInput
): ScheduleGenerationResult {
  const { profile, subjects, existingBlocks, reviews } = input;
  const referenceDate = input.referenceDate ?? new Date();
  const todayKey = toDateKey(referenceDate);
  const weekDateKeys = getWeekDateKeys(referenceDate);
  const weekEndKey = weekDateKeys[6] ?? todayKey;

  const preservedBlocks = existingBlocks.filter((block) => block.completed);

  if (subjects.length === 0) {
    return {
      blocks: preservedBlocks,
      generatedCount: 0,
      preservedCompletedCount: preservedBlocks.length,
    };
  }

  // Remaining capacity per day in minutes after preserved completed blocks
  const daySlots: { dayOfWeek: number; durationMin: number }[] = [];
  for (let day = 0; day < 7; day++) {
    if (!profile.activeDays[day]) continue;
    const goalMin = Math.round((profile.dailyGoalHours[day] ?? 0) * 60);
    const usedCompletedMin = preservedBlocks
      .filter((b) => b.dayOfWeek === day)
      .reduce((acc, b) => acc + b.durationMin, 0);
    const availableMin = Math.max(0, goalMin - usedCompletedMin);
    const durations = splitMinutesIntoSlots(availableMin);
    for (const durationMin of durations) {
      daySlots.push({ dayOfWeek: day, durationMin });
    }
  }

  if (daySlots.length === 0) {
    return {
      blocks: preservedBlocks,
      generatedCount: 0,
      preservedCompletedCount: preservedBlocks.length,
    };
  }

  const generated: StudyBlock[] = [];
  const usedSlotIndices = new Set<number>();

  // 1. Auto-inject due spaced reviews (1, 7, 30 days) skipping any already preserved
  const subjectIdSet = new Set(subjects.map((s) => s.id));
  const preservedReviewIds = new Set(
    preservedBlocks
      .map((b) => b.reviewId)
      .filter((id): id is string => Boolean(id))
  );
  const dueReviews = reviews
    .filter(
      (r) =>
        subjectIdSet.has(r.subjectId) &&
        !preservedReviewIds.has(r.id) &&
        r.dueDate <= weekEndKey
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  for (const review of dueReviews) {
    const targetDayIdx = weekDateKeys.findIndex((k) => k === review.dueDate);
    let slotIdx =
      targetDayIdx >= 0
        ? daySlots.findIndex(
            (slot, idx) =>
              !usedSlotIndices.has(idx) && slot.dayOfWeek === targetDayIdx
          )
        : -1;
    if (slotIdx < 0) {
      slotIdx = daySlots.findIndex((_, idx) => !usedSlotIndices.has(idx));
    }
    if (slotIdx < 0) break;

    usedSlotIndices.add(slotIdx);
    const slot = daySlots[slotIdx];
    const stepDays = review.intervals[review.intervalIndex] ?? 7;

    generated.push({
      id: createBlockId("auto-rev", generated.length),
      dayOfWeek: slot.dayOfWeek,
      subjectId: review.subjectId,
      type: "revisao",
      durationMin: Math.min(45, Math.max(30, slot.durationMin)),
      topic: `${review.topic} (Rev. ${stepDays}d)`,
      completed: false,
      isSpacedReview: true,
      reviewId: review.id,
    });
  }

  // 2. Minute-deficit weighted distribution guaranteeing harder subjects receive proportionally more hours
  const weightedSubjects = subjects.map((subject) => {
    const { totalWeight } = computeSubjectEffectiveWeight(subject, todayKey);
    const pendingTopics = subject.topics.filter((t) => !t.completed);
    const preservedMinutes = preservedBlocks
      .filter((b) => b.subjectId === subject.id)
      .reduce((sum, b) => sum + b.durationMin, 0);
    const preservedCount = preservedBlocks.filter(
      (b) => b.subjectId === subject.id
    ).length;

    return {
      subject,
      weight: totalWeight,
      allocatedMinutes: preservedMinutes,
      typeCursor: preservedCount % BLOCK_TYPE_CYCLE.length,
      topicCursor: 0,
      pendingTopics,
    };
  });

  const totalWeightSum = weightedSubjects.reduce((acc, s) => acc + s.weight, 0);
  const totalScheduledMinutes =
    preservedBlocks.reduce((sum, b) => sum + b.durationMin, 0) +
    daySlots.reduce(
      (sum, slot, idx) => (usedSlotIndices.has(idx) ? sum : sum + slot.durationMin),
      0
    );

  const lastSubjectByDay = new Map<number, string>();
  for (const b of [...preservedBlocks, ...generated]) {
    lastSubjectByDay.set(b.dayOfWeek, b.subjectId);
  }

  for (let i = 0; i < daySlots.length; i++) {
    if (usedSlotIndices.has(i)) continue;
    const slot = daySlots[i];

    // Target proportional minutes for each subject based on weight
    const ranked = [...weightedSubjects].sort((a, b) => {
      const targetA = (a.weight / totalWeightSum) * totalScheduledMinutes;
      const targetB = (b.weight / totalWeightSum) * totalScheduledMinutes;
      const deficitA = targetA - a.allocatedMinutes;
      const deficitB = targetB - b.allocatedMinutes;
      if (Math.abs(deficitB - deficitA) > 1) return deficitB - deficitA;
      return b.weight - a.weight;
    });

    const lastSubId = lastSubjectByDay.get(slot.dayOfWeek);
    let chosen = ranked[0];
    if (
      weightedSubjects.length > 1 &&
      chosen.subject.id === lastSubId &&
      ranked[1]
    ) {
      const targetTop =
        (chosen.weight / totalWeightSum) * totalScheduledMinutes;
      const targetAlt =
        (ranked[1].weight / totalWeightSum) * totalScheduledMinutes;
      const deficitTop = targetTop - chosen.allocatedMinutes;
      const deficitAlt = targetAlt - ranked[1].allocatedMinutes;
      if (deficitAlt >= deficitTop - 30) {
        chosen = ranked[1];
      }
    }

    chosen.allocatedMinutes += slot.durationMin;

    const blockType =
      BLOCK_TYPE_CYCLE[chosen.typeCursor % BLOCK_TYPE_CYCLE.length];
    chosen.typeCursor += 1;

    let topicLabel: string;
    if (chosen.pendingTopics.length > 0) {
      const topicObj =
        chosen.pendingTopics[chosen.topicCursor % chosen.pendingTopics.length];
      topicLabel = topicObj.title;
    } else if (chosen.subject.topics.length > 0) {
      const topicObj =
        chosen.subject.topics[chosen.topicCursor % chosen.subject.topics.length];
      topicLabel = topicObj.title;
    } else {
      topicLabel = `Tópico ${chosen.topicCursor + 1}`;
    }
    chosen.topicCursor += 1;

    generated.push({
      id: createBlockId("auto", generated.length),
      dayOfWeek: slot.dayOfWeek,
      subjectId: chosen.subject.id,
      type: blockType,
      durationMin: slot.durationMin,
      topic: topicLabel,
      completed: false,
    });

    lastSubjectByDay.set(slot.dayOfWeek, chosen.subject.id);
  }

  const allBlocks = [...preservedBlocks, ...generated].sort(
    (a, b) => a.dayOfWeek - b.dayOfWeek
  );

  return {
    blocks: allBlocks,
    generatedCount: generated.length,
    preservedCompletedCount: preservedBlocks.length,
  };
}
