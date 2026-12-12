/** Turns the skills attached to an agent into a prompt section. */
export function buildSkillBlock(skills = []) {
  const usable = (skills ?? []).filter((skill) => skill?.instructions);
  if (!usable.length) return "";
  return `SKILLS YOU FOLLOW — apply these playbooks whenever they fit the task:
${usable.map((skill) => `## ${skill.name}\n${skill.instructions}`).join("\n\n")}`;
}

export const skillIds = (agent) => (Array.isArray(agent?.skill_ids) ? agent.skill_ids : []);