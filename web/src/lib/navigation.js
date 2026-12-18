export const destinations = [
  { id: 'today', label: 'Today', path: '/today', icon: 'overview' },
  { id: 'members', label: 'People', path: '/people', icon: 'people', permission: 'canManageMembers' },
  { id: 'events', label: 'Calendar', path: '/calendar', icon: 'calendar', permission: 'canManageEvents' },
  { id: 'upcoming', label: 'Greetings', path: '/greetings', icon: 'heart', permission: 'canSendGreetings' },
  { id: 'tasks', label: 'Tasks', path: '/tasks', icon: 'tasks', permission: 'canManageTasks' },
  { id: 'analytics', label: 'Reports', path: '/reports', icon: 'reports', permission: 'canViewAnalytics' },
  { id: 'templates', label: 'Templates', path: '/templates', icon: 'document', permission: 'canManageTemplates' },
  { id: 'settings', label: 'Settings', path: '/settings', icon: 'settings', permission: ['canEditSettings', 'canManageUsers'] }
];
export const pageGroup = page => ({ memberForm: 'members', fastEntry: 'members', templateForm: 'templates' })[page] || page;
export const pathForPage = page => destinations.find(item => item.id === pageGroup(page))?.path || '/today';
export const pageFromPath = path => destinations.find(item => item.path === path.replace(/\/$/, ''))?.id || 'today';
export const hasPermission = (user, permission) => !permission || user?.role === 'superadmin' ||
  (Array.isArray(permission) ? permission.some(key => user?.permissions?.[key] === true) : user?.permissions?.[permission] === true);
export const accessibleDestinations = user => destinations.filter(item => hasPermission(user, item.permission));
