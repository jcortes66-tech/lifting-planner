// Where the Goals text is saved on the device.
export const GOALS_KEY = 'overview_goals';

// Where the chosen Fitness Level is saved on the device.
export const FITNESS_LEVEL_KEY = 'fitness_level';

export const GOAL_OPTIONS = [
  'Lift more',
  'Grow muscle',
  'Stay consistent',
  'Beginning a new journey',
  'Learn proper form',
  'Come back from a break',
  'Stay healthy',
];

export const FITNESS_LEVELS = [
  {
    level: 'Beginner',
    description:
      'New to structured training, or returning after a long break. Focused on learning proper form and building consistency.',
  },
  {
    level: 'Intermediate',
    description:
      'Comfortable with the basics and training consistently. Working on increasing weight and volume over time.',
  },
  {
    level: 'Advanced',
    description: 'Years of consistent training experience. Dialing in programming details to keep progressing.',
  },
];