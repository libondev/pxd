import componentList from './components.json'
import composableList from './composables.json'

const componentMenus = Object.entries(
  componentList.reduce<Record<string, { label: string; path: string }[]>>(
    (acc, { name, camelized, category }) => {
      acc[category] = acc[category] || []
      acc[category].push({
        label: camelized,
        path: `/components/${name}`,
      })

      return acc
    },
    {},
  ),
)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([group, children]) => ({
    group,
    children,
  }))

const composableMenus = composableList.map(({ name }) => {
  return {
    label: name,
    path: `/composables/${name}`,
  }
})

export const asideMenus = [
  {
    group: 'Guide',
    children: [
      {
        label: 'Introduction',
        path: '/guide/introduction',
      },
      {
        label: 'Installation',
        path: '/guide/installation',
      },
      {
        label: 'Installation Icon',
        path: '/guide/installation-icon',
      },
      {
        label: 'Components',
        path: '/guide/components',
      },
      {
        label: 'Styled',
        path: '/guide/styled',
      },
      {
        label: 'Icons',
        path: 'https://icones.js.org/collection/tabler',
        externalIcon: true,
      },
      {
        label: 'Agent',
        path: '/guide/agent',
      },
      {
        label: 'FAQ',
        path: '/guide/faq',
      },
    ],
  },
  ...componentMenus,
  {
    group: 'Composables',
    children: composableMenus,
  },
]
