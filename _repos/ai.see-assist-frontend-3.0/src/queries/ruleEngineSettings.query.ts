import {
  addRuleToPresetInRuleEngineSettings,
  deletePresetFromRuleEngineSettings,
  deleteRuleFromPresetInRuleEngineSettings,
  fetchRuleEngineSettings,
  addNewPresetIntoRuleEngineSettings,
  updateRuleConditionInPresetInRuleEngineSettings,
  updateRuleInPresetInRuleEngineSettings,
  addNewRuleConditionInPresetInRuleEngineSettings,
  deleteRuleConditionInPresetInRuleEngineSettings,
} from '../services/ruleEngineService';
import { useQuery, useMutation } from '@tanstack/react-query';

export interface RulePreset {
  id: string;
  name: string;
  rules: Rule[];
}

export interface Rule {
  id: string;
  name: string;
  active: boolean;
  conditions: Condition[];
  operator: 'AND' | 'OR';
}

export interface Condition {
  id: string;
  segmentationClass: string;
  feature: string;
  comparisonType: 'absolute' | 'relative';
  operator: '>' | '<' | '>=' | '<=' | '==' | '!=';
  value: number;
  relativeSegmentationClass?: string;
  relativeFeature?: string;
  multiplier?: number;
}

const getAllRuleEngineSettings = async (): Promise<RulePreset[]> => {
  const response: RulePreset[] = await fetchRuleEngineSettings();
  return response;
};

export const useRuleEngineSettings = () => {
  return useQuery({
    queryKey: ['ruleEngineSettings'],
    queryFn: getAllRuleEngineSettings,
  });
};

const addNewPreset = async (preset: string) => {
  const response: RulePreset = await addNewPresetIntoRuleEngineSettings(preset);
  return response;
};

const deletePreset = async (presetId: string) => {
  const response: RulePreset[] =
    await deletePresetFromRuleEngineSettings(presetId);
  return response;
};

const addNewRule = async (presetId: string, rule: Rule) => {
  const response: Rule = await addRuleToPresetInRuleEngineSettings(
    presetId,
    rule
  );
  return response;
};

const deleteRule = async (presetId: string, ruleId: string) => {
  const response: RulePreset[] = await deleteRuleFromPresetInRuleEngineSettings(
    presetId,
    ruleId
  );
  return response;
};

const updateRule = async (presetId: string, ruleId: string, rule: Rule) => {
  const response: Rule = await updateRuleInPresetInRuleEngineSettings(
    presetId,
    ruleId,
    rule
  );
  return response;
};

const updateRuleCondition = async (
  presetId: string,
  ruleId: string,
  conditionId: string,
  condition: Condition
) => {
  const response: RulePreset[] =
    await updateRuleConditionInPresetInRuleEngineSettings(
      presetId,
      ruleId,
      conditionId,
      condition
    );
  return response;
};

const addNewRuleCondition = async (
  presetId: string,
  ruleId: string,
  condition: Condition
) => {
  const response: Condition =
    await addNewRuleConditionInPresetInRuleEngineSettings(
      presetId,
      ruleId,
      condition
    );
  return response;
};

const deleteRuleCondition = async (
  presetId: string,
  ruleId: string,
  conditionId: string
) => {
  const response: RulePreset[] =
    await deleteRuleConditionInPresetInRuleEngineSettings(
      presetId,
      ruleId,
      conditionId
    );
  return response;
};

export const addNewPresetMutation = () => {
  return useMutation({
    mutationFn: (name: string) => addNewPreset(name),
  });
};

export const deletePresetMutation = () => {
  return useMutation({
    mutationFn: (presetId: string) => deletePreset(presetId),
  });
};

export const addNewRuleMutation = (presetId: string) => {
  return useMutation({
    mutationFn: (rule: Rule) => addNewRule(presetId, rule),
  });
};

export const deleteRuleMutation = (presetId: string) => {
  return useMutation({
    mutationFn: (ruleId: string) => deleteRule(presetId, ruleId),
  });
};

export const updateRuleMutation = (presetId: string) => {
  return useMutation({
    mutationFn: (ruleData: { ruleId: string; rule: Rule }) =>
      updateRule(presetId, ruleData.ruleId, ruleData.rule),
  });
};

export const addNewRuleConditionMutation = (presetId: string) => {
  return useMutation({
    mutationFn: (conditionData: { ruleId: string; condition: Condition }) =>
      addNewRuleCondition(
        presetId,
        conditionData.ruleId,
        conditionData.condition
      ),
  });
};

export const updateRuleConditionMutation = (presetId: string) => {
  return useMutation({
    mutationFn: (conditionData: {
      ruleId: string;
      conditionId: string;
      condition: Condition;
    }) =>
      updateRuleCondition(
        presetId,
        conditionData.ruleId,
        conditionData.conditionId,
        conditionData.condition
      ),
  });
};

export const deleteRuleConditionMutation = (presetId: string) => {
  return useMutation({
    mutationFn: (conditionData: { ruleId: string; conditionId: string }) =>
      deleteRuleCondition(
        presetId,
        conditionData.ruleId,
        conditionData.conditionId
      ),
  });
};
