// Academic rules. Change here only. Verify against the current SSU handbook.
const RULES = {
  maxPoint: 5,
  scale: [ // min score, letter, grade point
    [70, 'A', 5], [60, 'B', 4], [50, 'C', 3], [45, 'D', 2], [40, 'E', 1], [0, 'F', 0]
  ],
  classes: [ // min CGPA, label
    [4.5, 'First Class'], [3.5, 'Second Class Upper'], [2.4, 'Second Class Lower'],
    [1.5, 'Third Class'], [1.0, 'Pass'], [0, 'Fail']
  ],
  totalUnits: 150, // units required to graduate (set to your department's figure)
  passPoint: 1
};
