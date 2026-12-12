import { describe, expect, it } from 'vitest';

import * as ui from './index';

// Components are exported in PascalCase; hooks and helpers (useTheme, buttonClassName) are not components.
const components = Object.entries(ui).filter(([name]) => /^[A-Z]/.test(name));

describe('displayName', () => {
  describe('positive cases', () => {
    it.each(components)('is set on %s', (name, component) => {
      expect(component).toHaveProperty('displayName', name);
    });
  });
});
