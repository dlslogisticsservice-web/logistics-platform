export const autoTranslate = (text: string) => {
  const map: any = {
    "Users Management": "usersManagement",
    "Add User": "addUser",
    "Name": "name",
    "Email": "email",
    "Role": "role",
    "Organization": "organization",
    "Fleet Drivers": "drivers",
    "Available": "available",
    "Vehicle": "vehicle",
    "Settle Driver": "settleDriver"
  };

  return map[text] || text;
};