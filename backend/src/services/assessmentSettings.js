export function defaults() {
  return {
    module2QuestionLimit: 50, module2UnlockedDay: 1,
    module2WindowEnabled: false,
    module2WindowStartHour: 19, module2WindowEndHour: 22,
    module2AdminBypass: false, keyboardTargetMinutes: 10, module1WordTarget:300,
    module4Override: true
  };
}

export function settingsFor(record) {
  const settings = defaults();
  for (const key of Object.keys(settings)) {
    if (record?.[key] !== undefined) settings[key] = record[key];
  }
  return settings;
}

export function changeSettings(record, input) {
  const settings = settingsFor(record);
  const ranges = {module2QuestionLimit:[3,100], module2UnlockedDay:[1,30],
    module2WindowStartHour:[0,23],module2WindowEndHour:[0,23],keyboardTargetMinutes:[1,1440],module1WordTarget:[50,2000]};
  let changed = false;
  for (const [key,value] of Object.entries(input)) {
    if (!Object.hasOwn(settings,key)) continue;
    const range = ranges[key];
    if (range ? !Number.isInteger(value) || value<range[0] || value>range[1] : typeof value!=='boolean') {
      throw Object.assign(new Error('Invalid setting for ' + key), {status:400});
    }
    settings[key] = value;
    changed = true;
  }
  if (!changed || settings.module2WindowStartHour === settings.module2WindowEndHour)
    throw Object.assign(new Error('Choose distinct start and end hours.'), {status:400});
  return settings;
}

export function windowOpen(record, now=new Date()) {
  const {module2WindowEnabled:enabled,module2AdminBypass:bypass,
    module2WindowStartHour:start,module2WindowEndHour:end} = settingsFor(record);
  if (!enabled || bypass) return true;
  const h = now.getHours();
  return start < end ? h >= start && h < end : h >= start || h < end;
}
