// postcss.config.js
module.exports = {
  plugins: {
    'postcss-import': {},
    'tailwindcss/nesting': 'postcss-nesting',
    tailwindcss: {},
    'postcss-preset-env': {
      features: {
        'nesting-rules': true,
        // Keep inset-inline-*/margin-inline/padding-inline as authored.
        // preset-env otherwise downgrades them to physical LTR properties,
        // which mirrors every decoration to the wrong side in an RTL store.
        'logical-properties-and-values': false,
      },
    },
  }
}
