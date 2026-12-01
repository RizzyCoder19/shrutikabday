export interface LetterSection {
  type: "greeting" | "paragraph" | "highlight" | "closing" | "signoff";
  text: string;
}

export const BIRTHDAY_LETTER: {
  title: string;
  date: string;
  sections: LetterSection[];
} = {
  title: "For Shruti",
  date: "25 November 2026",
  sections: [
    {
      type: "greeting",
      text: "Gheli,",
    },
    {
      type: "paragraph",
      text: "Pata hai, kabhi kabhi sochta hoon toh hasi aati hai ki ek simple si birthday story reply se baat shuru hui thi. Aur tera pehla sawaal bhi kya tha — \"Who are you?\"",
    },
    {
      type: "paragraph",
      text: "Phir dheere dheere baatein hui, thodi masti, thode arguments, beech-beech mein awkward pauses... aur haan, woh ₹100 wala naam jaanne ka scene bhi. Kuch moments kitne random the yaar, but somehow yaad reh gaye.",
    },
    {
      type: "highlight",
      text: "Teri ek baat hai.. tu apni hi duniya mein rehti hai, apne opinions, apne nakhre aur apna alag hi andaaz. Kabhi kabhi toh aapke nakhre handle karna bhi alag project lagta hai. 😂 But honestly, wahi toh teri personality hai. Tu khud ko itna overthink mat kiya kar.",
    },
    {
      type: "paragraph",
      text: "Bas chahta hoon ki aane wala saal tere liye achha ho. Tu khush rahe, apne goals achieve kare, naye experiences le aur khud par proud feel kare.",
    },
    {
      type: "closing",
      text: "Ye sab banane ka mann tha, toh bana diya. Koi expectation nahi, bas ek chhota sa gift from my side.",
    },
    {
      type: "signoff",
      text: "Happy Birthday, Gheli.",
    },
  ],
};
