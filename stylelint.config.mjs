/** @type {import('stylelint').Config} */

const config = {
  extends: ["stylelint-config-standard"],
  overrides: [
    {
      files: ["**/*.module.css"],
      rules: { "selector-class-pattern": "^[a-z][a-zA-Z0-9]*$" },
    },
  ],
  rules: {
    "rule-empty-line-before": [
      "always",
      {
        except: ["first-nested"],
        ignore: ["after-comment"],
      },
    ],
    "import-notation": null,
    // Keep responsive rules usable in browsers without range syntax.
    "media-feature-range-notation": "prefix",

    // Ignore redundant overflow longhands; keep this check for other properties.
    "declaration-block-no-redundant-longhand-properties": [
      true,
      { ignoreShorthands: ["overflow"] },
    ],

    // Global class names use kebab-case, with optional BEM __element and --modifier parts.
    "selector-class-pattern":
      "^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:__[a-z][a-z0-9]*(?:-[a-z0-9]+)*)?(?:--[a-z][a-z0-9]*(?:-[a-z0-9]+)*)?$",
  },
};

export default config;
