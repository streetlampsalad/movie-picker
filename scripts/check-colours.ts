// Part of the static check: colours come from design tokens, never written straight into the app.
import { globSync, readFileSync } from 'node:fs'

/** The design system (D2) defines colours in these files. Everywhere else uses them by name. */
const TOKEN_FILES = /(^|\/)tokens\.(css|ts)$/

const NAMED = `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue
  blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan
  darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen
  darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey
  darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite
  forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink
  indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral
  lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen
  lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta
  maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
  mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin
  navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen
  paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red
  rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue
  slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white
  whitesmoke yellow yellowgreen`.split(/\s+/)

const LITERAL =
  /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i
const COLOUR_PROPERTY =
  /(?<![\w-])(?:[a-z-]*color|[a-z]*Color|background|border(?:-[a-z]+)?|outline|fill|stroke|box-?[sS]hadow|text-?[sS]hadow)\s*:\s*([^;{}\n]+)/gi
const NAMED_WORD = new RegExp(`(?<![\\w-])(?:${NAMED.join('|')})(?![\\w-])`, 'i')

/** The line numbers in `source` that write a colour directly. */
export function rawColourLines(source: string): number[] {
  return source.split('\n').flatMap((line, index) => {
    const named = [...line.matchAll(COLOUR_PROPERTY)].some((match) =>
      NAMED_WORD.test(match[1] ?? ''),
    )
    return LITERAL.test(line) || named ? [index + 1] : []
  })
}

if (import.meta.main) {
  const files = globSync('src/web/**/*.{ts,tsx,css,html}').filter((f) => !TOKEN_FILES.test(f))
  const found = files.flatMap((file) =>
    rawColourLines(readFileSync(file, 'utf8')).map((line) => `${file}:${String(line)}`),
  )
  if (found.length > 0) {
    console.error(`Raw colours outside design tokens:\n  ${found.join('\n  ')}`)
    process.exit(1)
  }
  console.log(`colours: ${String(files.length)} files use no raw colours`)
}
