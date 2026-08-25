const React = require('react');

function createMockIcon(name) {
  const MockIcon = ({ size = 24, color = '#000', ...props }) =>
    React.createElement('View', {
      testID: `lucide-icon-${name}`,
      accessibilityLabel: name,
      ...props,
    });
  MockIcon.displayName = name;
  return MockIcon;
}

module.exports = new Proxy(
  {},
  {
    get(_, name) {
      if (typeof name === 'string') {
        return createMockIcon(name);
      }
      return undefined;
    },
  },
);
