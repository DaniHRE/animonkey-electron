import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reorderSidebarRoute } from '../src/lib/sidebar-route-order.ts';

test('sidebar route can be moved to a later position', () => {
  assert.deepEqual(
    reorderSidebarRoute(
      ['schedule', 'activity', 'updates'],
      'schedule',
      'updates',
    ),
    ['activity', 'updates', 'schedule'],
  );
});

test('sidebar route can be moved to an earlier position', () => {
  assert.deepEqual(
    reorderSidebarRoute(
      ['schedule', 'activity', 'updates'],
      'updates',
      'schedule',
    ),
    ['updates', 'schedule', 'activity'],
  );
});

test('sidebar route reordering rejects missing or unchanged targets', () => {
  const order = ['schedule', 'activity', 'updates'];
  assert.equal(reorderSidebarRoute(order, 'activity', 'activity'), null);
  assert.equal(reorderSidebarRoute(order, 'activity', 'watch-later'), null);
  assert.deepEqual(order, ['schedule', 'activity', 'updates']);
});
