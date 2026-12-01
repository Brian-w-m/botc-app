/** @type {import('stylelint').Config} */

export default {
  extends: ["stylelint-config-standard"],
  rules: {
    "rule-empty-line-before": [
      "always",
      {
        except: ["first-nested"],
        ignore: ["after-comment"],
      },
    ],
    "import-notation": null,

    // Ignore redundant overflow longhands; keep this check for other properties.
    "declaration-block-no-redundant-longhand-properties": [
      true,
      { ignoreShorthands: ["overflow"] },
    ],

    // Class names use kebab-case, with optional BEM __element and --modifier parts.
    "selector-class-pattern":
      "^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:__[a-z][a-z0-9]*(?:-[a-z0-9]+)*)?(?:--[a-z][a-z0-9]*(?:-[a-z0-9]+)*)?$",
  },
};
