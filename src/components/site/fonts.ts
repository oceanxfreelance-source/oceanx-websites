import { Archivo, Barlow_Condensed, Bricolage_Grotesque, Cormorant_Garamond, DM_Sans, Epilogue, Figtree, Fraunces, Instrument_Serif, Karla, Libre_Franklin, Manrope, Marcellus, Newsreader, Outfit, Sora, Syne, Unbounded, Work_Sans, Young_Serif } from "next/font/google";

// Fonts are only downloaded by the browser when a website's theme uses them, hence preload: false.
const fraunces = Fraunces({ subsets: ["latin"], variable: "--f-fraunces", preload: false });
const marcellus = Marcellus({ subsets: ["latin"], weight: "400", variable: "--f-marcellus", preload: false });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-cormorant", preload: false });
const instrument = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--f-instrument-serif", preload: false });
const newsreader = Newsreader({ subsets: ["latin"], variable: "--f-newsreader", preload: false });
const young = Young_Serif({ subsets: ["latin"], weight: "400", variable: "--f-young-serif", preload: false });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--f-bricolage", preload: false });
const syne = Syne({ subsets: ["latin"], variable: "--f-syne", preload: false });
const unbounded = Unbounded({ subsets: ["latin"], variable: "--f-unbounded", preload: false });
const archivo = Archivo({ subsets: ["latin"], variable: "--f-archivo", preload: false });
// The width axis is what makes this the expanded cut; site.css asks for 125%.
const archivoExpanded = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--f-archivo-expanded", preload: false });
const barlow = Barlow_Condensed({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--f-barlow-condensed", preload: false });
const epilogue = Epilogue({ subsets: ["latin"], variable: "--f-epilogue", preload: false });
const outfit = Outfit({ subsets: ["latin"], variable: "--f-outfit", preload: false });
const sora = Sora({ subsets: ["latin"], variable: "--f-sora", preload: false });
const figtree = Figtree({ subsets: ["latin"], variable: "--f-figtree", preload: false });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--f-dm-sans", preload: false });
const karla = Karla({ subsets: ["latin"], variable: "--f-karla", preload: false });
const manrope = Manrope({ subsets: ["latin"], variable: "--f-manrope", preload: false });
const franklin = Libre_Franklin({ subsets: ["latin"], variable: "--f-libre-franklin", preload: false });
const work = Work_Sans({ subsets: ["latin"], variable: "--f-work-sans", preload: false });

export const siteFontVariables = [fraunces, marcellus, cormorant, instrument, newsreader, young, bricolage, syne, unbounded, archivo, archivoExpanded, barlow, epilogue, outfit, sora, figtree, dmSans, karla, manrope, franklin, work].map((f) => f.variable).join(" ");
