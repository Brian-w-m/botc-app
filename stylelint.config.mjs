/** @type {import('stylelint').Config} */

const config = {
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
    // Keep responsive rules usable in browsers without range syntax.
    "media-feature-range-notation": "prefix",

    // Ignore redundant overflow longhands; keep this check for other properties.
    "declaration-block-no-redundant-longhand-properties": [
      true,
      { ignoreShorthands: ["overflow"] },
    ],

    "selector-class-pattern": "^[a-z][a-zA-Z0-9]*$",
  },
};

export default config;
