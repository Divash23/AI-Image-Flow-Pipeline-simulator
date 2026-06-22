import {
  Rule,
  RulePreset,
  Condition,
} from '../queries/ruleEngineSettings.query';

const defaultRuleEngineSettings: RulePreset[] = [
  {
    id: 'preset-1',
    name: 'Default Quality Check',
    rules: [
      {
        id: 'rule-1',
        name: 'Scratch Length Check',
        active: true,
        conditions: [
          {
            id: 'condition-1',
            segmentationClass: 'scratch',
            feature: 'span',
            comparisonType: 'absolute',
            operator: '>',
            value: 50,
          },
        ],
        operator: 'AND',
      },
      {
        id: 'rule-2',
        name: 'Dent Size Analysis',
        active: true,
        conditions: [
          {
            id: 'condition-2',
            segmentationClass: 'dent',
            feature: 'area',
            comparisonType: 'relative',
            operator: '>=',
            value: 0.01,
            relativeSegmentationClass: 'object',
            relativeFeature: 'area',
            multiplier: 1,
          },
        ],
        operator: 'AND',
      },
    ],
  },
];

export const fetchRuleEngineSettings = async () => {
  const ruleEngineSettings = localStorage.getItem('ruleEngineSettings');
  if (ruleEngineSettings) {
    return JSON.parse(ruleEngineSettings);
  } else {
    localStorage.setItem(
      'ruleEngineSettings',
      JSON.stringify(defaultRuleEngineSettings)
    );
    return defaultRuleEngineSettings;
  }
};

export const addNewPresetIntoRuleEngineSettings = async (name: string) => {
  const ruleEngineSettings = await fetchRuleEngineSettings();
  const newPreset: RulePreset = {
    id: `preset-${ruleEngineSettings.length + 1}`,
    name,
    rules: [],
  };
  ruleEngineSettings.push(newPreset);
  localStorage.setItem(
    'ruleEngineSettings',
    JSON.stringify(ruleEngineSettings)
  );
  return newPreset;
};

export const deletePresetFromRuleEngineSettings = async (presetId: string) => {
  const ruleEngineSettings = await fetchRuleEngineSettings();
  const index = ruleEngineSettings.findIndex(
    (preset: RulePreset) => preset.id === presetId
  );
  ruleEngineSettings.splice(index, 1);
  localStorage.setItem(
    'ruleEngineSettings',
    JSON.stringify(ruleEngineSettings)
  );
  return ruleEngineSettings;
};

export const addRuleToPresetInRuleEngineSettings = async (
  presetId: string,
  rule: Rule
) => {
  const ruleEngineSettings = await fetchRuleEngineSettings();
  const index = ruleEngineSettings.findIndex(
    (preset: RulePreset) => preset.id === presetId
  );
  const newRule: Rule = {
    ...rule,
    id: `rule-${Date.now()}`,
  };
  ruleEngineSettings[index].rules.push(newRule);
  localStorage.setItem(
    'ruleEngineSettings',
    JSON.stringify(ruleEngineSettings)
  );
  return newRule;
};

export const deleteRuleFromPresetInRuleEngineSettings = async (
  presetId: string,
  ruleId: string
) => {
  const ruleEngineSettings = await fetchRuleEngineSettings();
  const index = ruleEngineSettings.findIndex(
    (preset: RulePreset) => preset.id === presetId
  );
  ruleEngineSettings[index].rules = ruleEngineSettings[index].rules.filter(
    (rule: Rule) => rule.id !== ruleId
  );
  localStorage.setItem(
    'ruleEngineSettings',
    JSON.stringify(ruleEngineSettings)
  );
  return ruleEngineSettings;
};

export const updateRuleInPresetInRuleEngineSettings = async (
  presetId: string,
  ruleId: string,
  rule: Rule
) => {
  const ruleEngineSettings = await fetchRuleEngineSettings();
  const index = ruleEngineSettings.findIndex(
    (preset: RulePreset) => preset.id === presetId
  );
  ruleEngineSettings[index].rules = ruleEngineSettings[index].rules.map(
    (r: Rule) => (r.id === ruleId ? rule : r)
  );
  localStorage.setItem(
    'ruleEngineSettings',
    JSON.stringify(ruleEngineSettings)
  );
  return ruleEngineSettings;
};

export const addNewRuleConditionInPresetInRuleEngineSettings = async (
  presetId: string,
  ruleId: string,
  condition: Condition
) => {
  const ruleEngineSettings = await fetchRuleEngineSettings();
  const index = ruleEngineSettings.findIndex(
    (preset: RulePreset) => preset.id === presetId
  );
  const newCondition: Condition = {
    ...condition,
    id: `condition-${Date.now()}`,
  };
  ruleEngineSettings[index].rules = ruleEngineSettings[index].rules.map(
    (r: Rule) =>
      r.id === ruleId
        ? { ...r, conditions: [...r.conditions, newCondition] }
        : r
  );
  localStorage.setItem(
    'ruleEngineSettings',
    JSON.stringify(ruleEngineSettings)
  );
  return newCondition;
};

export const updateRuleConditionInPresetInRuleEngineSettings = async (
  presetId: string,
  ruleId: string,
  conditionId: string,
  condition: Condition
) => {
  const ruleEngineSettings = await fetchRuleEngineSettings();
  const index = ruleEngineSettings.findIndex(
    (preset: RulePreset) => preset.id === presetId
  );
  ruleEngineSettings[index].rules = ruleEngineSettings[index].rules.map(
    (r: Rule) =>
      r.id === ruleId
        ? {
            ...r,
            conditions: r.conditions.map(c =>
              c.id === conditionId ? condition : c
            ),
          }
        : r
  );
  localStorage.setItem(
    'ruleEngineSettings',
    JSON.stringify(ruleEngineSettings)
  );
  return ruleEngineSettings;
};

export const deleteRuleConditionInPresetInRuleEngineSettings = async (
  presetId: string,
  ruleId: string,
  conditionId: string
) => {
  const ruleEngineSettings = await fetchRuleEngineSettings();
  const index = ruleEngineSettings.findIndex(
    (preset: RulePreset) => preset.id === presetId
  );
  ruleEngineSettings[index].rules = ruleEngineSettings[index].rules.map(
    (r: Rule) =>
      r.id === ruleId
        ? { ...r, conditions: r.conditions.filter(c => c.id !== conditionId) }
        : r
  );
  localStorage.setItem(
    'ruleEngineSettings',
    JSON.stringify(ruleEngineSettings)
  );
  return ruleEngineSettings;
};
