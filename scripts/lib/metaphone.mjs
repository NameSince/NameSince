// Double Metaphone (Lawrence Philips, 2000), a faithful port of the original C++ rules.
// doubleMetaphone(word) -> [primary, secondary], each at most 4 chars.

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U', 'Y']);

export function doubleMetaphone(word) {
  let primary = '';
  let secondary = '';
  const original = String(word || '').toUpperCase().replace(/[^A-Z\u00C7\u00D1 ]/g, '');
  const length = original.length;
  if (!length) return ['', ''];
  const last = length - 1;
  const value = original + '     '; // padding so lookahead never runs off the end
  let index = 0;

  const isVowel = (i) => VOWELS.has(value[i]);
  const at = (start, len, ...list) => {
    if (start < 0) return false;
    const s = value.substr(start, len);
    for (let k = 0; k < list.length; k++) if (list[k] === s) return true;
    return false;
  };
  const add = (p, s = p) => { primary += p; secondary += s; };

  const slavoGermanic = /W|K|CZ|WITZ/.test(original);
  const germanic = at(0, 4, 'VAN ', 'VON ') || at(0, 3, 'SCH');

  // Skip these when at start of word
  if (at(0, 2, 'GN', 'KN', 'PN', 'WR', 'PS')) index += 1;

  // Initial 'X' is pronounced 'Z' e.g. 'Xavier'
  if (value[0] === 'X') {
    add('S');
    index += 1;
  }

  while (index < length && (primary.length < 4 || secondary.length < 4)) {
    switch (value[index]) {
      case 'A': case 'E': case 'I': case 'O': case 'U': case 'Y':
        if (index === 0) add('A'); // all initial vowels map to 'A'
        index += 1;
        break;

      case 'B':
        add('P');
        index += value[index + 1] === 'B' ? 2 : 1;
        break;

      case '\u00C7':
        add('S');
        index += 1;
        break;

      case 'C':
        // Various Germanic
        if (index > 1 && !isVowel(index - 2) && at(index - 1, 3, 'ACH') && value[index + 2] !== 'I' &&
            (value[index + 2] !== 'E' || at(index - 2, 6, 'BACHER', 'MACHER'))) {
          add('K');
          index += 2;
          break;
        }
        // Special case 'Caesar'
        if (index === 0 && at(index, 6, 'CAESAR')) {
          add('S');
          index += 2;
          break;
        }
        // Italian 'Chianti'
        if (at(index, 4, 'CHIA')) {
          add('K');
          index += 2;
          break;
        }
        if (at(index, 2, 'CH')) {
          // 'Michael'
          if (index > 0 && at(index, 4, 'CHAE')) {
            add('K', 'X');
            index += 2;
            break;
          }
          // Greek roots e.g. 'chemistry', 'chorus'
          if (index === 0 && (at(index + 1, 5, 'HARAC', 'HARIS') || at(index + 1, 3, 'HOR', 'HYM', 'HIA', 'HEM')) &&
              !at(0, 5, 'CHORE')) {
            add('K');
            index += 2;
            break;
          }
          // Germanic, Greek, or otherwise 'ch' for 'kh' sound
          if (germanic || at(index - 2, 6, 'ORCHES', 'ARCHIT', 'ORCHID') || at(index + 2, 1, 'T', 'S') ||
              ((at(index - 1, 1, 'A', 'O', 'U', 'E') || index === 0) &&
                at(index + 2, 1, 'L', 'R', 'N', 'M', 'B', 'H', 'F', 'V', 'W', ' '))) {
            add('K');
          } else if (index > 0) {
            if (at(0, 2, 'MC')) add('K'); // e.g. 'McHugh'
            else add('X', 'K');
          } else {
            add('X');
          }
          index += 2;
          break;
        }
        // e.g. 'Czerny'
        if (at(index, 2, 'CZ') && !at(index - 2, 4, 'WICZ')) {
          add('S', 'X');
          index += 2;
          break;
        }
        // e.g. 'Focaccia'
        if (at(index + 1, 3, 'CIA')) {
          add('X');
          index += 3;
          break;
        }
        // Double 'C', but not if e.g. 'McClellan'
        if (at(index, 2, 'CC') && !(index === 1 && value[0] === 'M')) {
          // 'Bellocchio' but not 'Bacchus'
          if (at(index + 2, 1, 'I', 'E', 'H') && !at(index + 2, 2, 'HU')) {
            // 'Accident', 'Accede', 'Succeed'
            if ((index === 1 && value[0] === 'A') || at(index - 1, 5, 'UCCEE', 'UCCES')) add('KS');
            else add('X'); // 'Bacci', 'Bertucci', other Italian
            index += 3;
            break;
          }
          // Pierce's rule
          add('K');
          index += 2;
          break;
        }
        if (at(index, 2, 'CK', 'CG', 'CQ')) {
          add('K');
          index += 2;
          break;
        }
        if (at(index, 2, 'CI', 'CE', 'CY')) {
          // Italian vs. English
          if (at(index, 3, 'CIO', 'CIE', 'CIA')) add('S', 'X');
          else add('S');
          index += 2;
          break;
        }
        add('K');
        // 'Mac Caffrey', 'Mac Gregor'
        if (at(index + 1, 2, ' C', ' Q', ' G')) index += 3;
        else if (at(index + 1, 1, 'C', 'K', 'Q') && !at(index + 1, 2, 'CE', 'CI')) index += 2;
        else index += 1;
        break;

      case 'D':
        if (at(index, 2, 'DG')) {
          if (at(index + 2, 1, 'I', 'E', 'Y')) { // e.g. 'edge'
            add('J');
            index += 3;
          } else { // e.g. 'Edgar'
            add('TK');
            index += 2;
          }
          break;
        }
        add('T');
        index += at(index, 2, 'DT', 'DD') ? 2 : 1;
        break;

      case 'F':
        add('F');
        index += value[index + 1] === 'F' ? 2 : 1;
        break;

      case 'G':
        if (value[index + 1] === 'H') {
          if (index > 0 && !isVowel(index - 1)) {
            add('K');
            index += 2;
            break;
          }
          if (index === 0) {
            // 'Ghislane', 'Ghiradelli'
            if (value[index + 2] === 'I') add('J');
            else add('K');
            index += 2;
            break;
          }
          // Parker's rule (with refinements) e.g. 'Hugh'
          if ((index > 1 && at(index - 2, 1, 'B', 'H', 'D')) ||
              (index > 2 && at(index - 3, 1, 'B', 'H', 'D')) ||
              (index > 3 && at(index - 4, 1, 'B', 'H'))) {
            index += 2;
            break;
          }
          // e.g. 'laugh', 'McLaughlin', 'cough', 'gough', 'rough', 'tough'
          if (index > 2 && value[index - 1] === 'U' && at(index - 3, 1, 'C', 'G', 'L', 'R', 'T')) add('F');
          else if (index > 0 && value[index - 1] !== 'I') add('K');
          index += 2;
          break;
        }
        if (value[index + 1] === 'N') {
          if (index === 1 && isVowel(0) && !slavoGermanic) add('KN', 'N');
          else if (!at(index + 2, 2, 'EY') && value[index + 1] !== 'Y' && !slavoGermanic) add('N', 'KN'); // not 'Cagney'
          else add('KN');
          index += 2;
          break;
        }
        // 'Tagliaro'
        if (at(index + 1, 2, 'LI') && !slavoGermanic) {
          add('KL', 'L');
          index += 2;
          break;
        }
        // -ges-, -gep-, -gel-, -gie- at beginning
        if (index === 0 && (value[index + 1] === 'Y' ||
            at(index + 1, 2, 'ES', 'EP', 'EB', 'EL', 'EY', 'IB', 'IL', 'IN', 'IE', 'EI', 'ER'))) {
          add('K', 'J');
          index += 2;
          break;
        }
        // -ger-, -gy-
        if ((at(index + 1, 2, 'ER') || value[index + 1] === 'Y') && !at(0, 6, 'DANGER', 'RANGER', 'MANGER') &&
            !at(index - 1, 1, 'E', 'I') && !at(index - 1, 3, 'RGY', 'OGY')) {
          add('K', 'J');
          index += 2;
          break;
        }
        // Italian e.g. 'Biaggi'
        if (at(index + 1, 1, 'E', 'I', 'Y') || at(index - 1, 4, 'AGGI', 'OGGI')) {
          if (germanic || at(index + 1, 2, 'ET')) add('K'); // obvious Germanic
          else if (at(index + 1, 4, 'IER ')) add('J'); // always soft if French ending
          else add('J', 'K');
          index += 2;
          break;
        }
        add('K');
        index += value[index + 1] === 'G' ? 2 : 1;
        break;

      case 'H':
        // Only keep if first & before vowel, or between 2 vowels
        if ((index === 0 || isVowel(index - 1)) && isVowel(index + 1)) {
          add('H');
          index += 2;
        } else {
          index += 1;
        }
        break;

      case 'J':
        // Obvious Spanish, 'Jose', 'San Jacinto'
        if (at(index, 4, 'JOSE') || at(0, 4, 'SAN ')) {
          if ((index === 0 && value[index + 4] === ' ') || at(0, 4, 'SAN ')) add('H');
          else add('J', 'H');
          index += 1;
          break;
        }
        if (index === 0) add('J', 'A'); // Yankelovich / Jankelowicz
        else if (isVowel(index - 1) && !slavoGermanic && (value[index + 1] === 'A' || value[index + 1] === 'O')) add('J', 'H'); // 'bajador'
        else if (index === last) add('J', '');
        else if (!at(index + 1, 1, 'L', 'T', 'K', 'S', 'N', 'M', 'B', 'Z') && !at(index - 1, 1, 'S', 'K', 'L')) add('J');
        index += value[index + 1] === 'J' ? 2 : 1;
        break;

      case 'K':
        add('K');
        index += value[index + 1] === 'K' ? 2 : 1;
        break;

      case 'L':
        if (value[index + 1] === 'L') {
          // Spanish e.g. 'Cabrillo', 'Gallegos'
          if ((index === length - 3 && at(index - 1, 4, 'ILLO', 'ILLA', 'ALLE')) ||
              ((at(last - 1, 2, 'AS', 'OS') || at(last, 1, 'A', 'O')) && at(index - 1, 4, 'ALLE'))) {
            add('L', '');
            index += 2;
            break;
          }
          index += 2;
        } else {
          index += 1;
        }
        add('L');
        break;

      case 'M':
        add('M');
        // 'Dumb', 'Thumb'
        if ((at(index - 1, 3, 'UMB') && (index + 1 === last || at(index + 2, 2, 'ER'))) || value[index + 1] === 'M') index += 2;
        else index += 1;
        break;

      case 'N':
        add('N');
        index += value[index + 1] === 'N' ? 2 : 1;
        break;

      case '\u00D1':
        add('N');
        index += 1;
        break;

      case 'P':
        if (value[index + 1] === 'H') {
          add('F');
          index += 2;
          break;
        }
        // also account for 'Campbell' and 'raspberry'
        add('P');
        index += at(index + 1, 1, 'P', 'B') ? 2 : 1;
        break;

      case 'Q':
        add('K');
        index += value[index + 1] === 'Q' ? 2 : 1;
        break;

      case 'R':
        // French e.g. 'Rogier', but exclude 'Hochmeier'
        if (index === last && !slavoGermanic && at(index - 2, 2, 'IE') && !at(index - 4, 2, 'ME', 'MA')) add('', 'R');
        else add('R');
        index += value[index + 1] === 'R' ? 2 : 1;
        break;

      case 'S':
        // 'island', 'isle', 'carlisle', 'carlysle'
        if (at(index - 1, 3, 'ISL', 'YSL')) {
          index += 1;
          break;
        }
        // 'sugar-'
        if (index === 0 && at(index, 5, 'SUGAR')) {
          add('X', 'S');
          index += 1;
          break;
        }
        if (at(index, 2, 'SH')) {
          if (at(index + 1, 4, 'HEIM', 'HOEK', 'HOLM', 'HOLZ')) add('S'); // Germanic
          else add('X');
          index += 2;
          break;
        }
        // Italian & Armenian
        if (at(index, 3, 'SIO', 'SIA') || at(index, 4, 'SIAN')) {
          if (!slavoGermanic) add('S', 'X');
          else add('S');
          index += 3;
          break;
        }
        // German & anglicisations: 'Smith' matches 'Schmidt', 'Snider' matches 'Schneider'; -sz- Slavic
        if ((index === 0 && at(index + 1, 1, 'M', 'N', 'L', 'W')) || at(index + 1, 1, 'Z')) {
          add('S', 'X');
          index += at(index + 1, 1, 'Z') ? 2 : 1;
          break;
        }
        if (at(index, 2, 'SC')) {
          // Schlesinger's rule
          if (value[index + 2] === 'H') {
            // Dutch origin e.g. 'school', 'schooner'
            if (at(index + 3, 2, 'OO', 'ER', 'EN', 'UY', 'ED', 'EM')) {
              if (at(index + 3, 2, 'ER', 'EN')) add('X', 'SK'); // 'Schermerhorn', 'Schenker'
              else add('SK');
              index += 3;
              break;
            }
            if (index === 0 && !isVowel(3) && value[3] !== 'W') add('X', 'S');
            else add('X');
            index += 3;
            break;
          }
          if (at(index + 2, 1, 'I', 'E', 'Y')) {
            add('S');
            index += 3;
            break;
          }
          add('SK');
          index += 3;
          break;
        }
        // French e.g. 'resnais', 'artois'
        if (index === last && at(index - 2, 2, 'AI', 'OI')) add('', 'S');
        else add('S');
        index += at(index + 1, 1, 'S', 'Z') ? 2 : 1;
        break;

      case 'T':
        if (at(index, 4, 'TION') || at(index, 3, 'TIA', 'TCH')) {
          add('X');
          index += 3;
          break;
        }
        if (at(index, 2, 'TH') || at(index, 3, 'TTH')) {
          // 'Thomas', 'Thames' or Germanic
          if (at(index + 2, 2, 'OM', 'AM') || germanic) add('T');
          else add('0', 'T');
          index += 2;
          break;
        }
        add('T');
        index += at(index + 1, 1, 'T', 'D') ? 2 : 1;
        break;

      case 'V':
        add('F');
        index += value[index + 1] === 'V' ? 2 : 1;
        break;

      case 'W':
        if (at(index, 2, 'WR')) {
          add('R');
          index += 2;
          break;
        }
        if (index === 0 && (isVowel(index + 1) || at(index, 2, 'WH'))) {
          // Wasserman should match Vasserman
          if (isVowel(index + 1)) add('A', 'F');
          else add('A'); // Uomo should match Womo
        }
        // Arnow should match Arnoff
        if ((index === last && isVowel(index - 1)) || at(index - 1, 5, 'EWSKI', 'EWSKY', 'OWSKI', 'OWSKY') || at(0, 3, 'SCH')) {
          add('', 'F');
          index += 1;
          break;
        }
        // Polish e.g. 'Filipowicz'
        if (at(index, 4, 'WICZ', 'WITZ')) {
          add('TS', 'FX');
          index += 4;
          break;
        }
        index += 1;
        break;

      case 'X':
        // French e.g. 'breaux'
        if (!(index === last && (at(index - 3, 3, 'IAU', 'EAU') || at(index - 2, 2, 'AU', 'OU')))) add('KS');
        index += at(index + 1, 1, 'C', 'X') ? 2 : 1;
        break;

      case 'Z':
        // Chinese pinyin e.g. 'Zhao'
        if (value[index + 1] === 'H') {
          add('J');
          index += 2;
          break;
        }
        if (at(index + 1, 2, 'ZO', 'ZI', 'ZA') || (slavoGermanic && index > 0 && value[index - 1] !== 'T')) add('S', 'TS');
        else add('S');
        index += value[index + 1] === 'Z' ? 2 : 1;
        break;

      default:
        index += 1;
    }
  }

  return [primary.slice(0, 4), secondary.slice(0, 4)];
}
