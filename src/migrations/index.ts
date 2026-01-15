import * as migration_20260115_034511_survey_redesign from './20260115_034511_survey_redesign';

export const migrations = [
  {
    up: migration_20260115_034511_survey_redesign.up,
    down: migration_20260115_034511_survey_redesign.down,
    name: '20260115_034511_survey_redesign'
  },
];
