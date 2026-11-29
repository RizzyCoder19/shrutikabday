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
      text: "Do saal pehle bas ek simple birthday reply se baat shuru hui thi, aur tumne seedha pooch liya tha ki main kaun hoon. Tab se leke ab tak kaafi kuch aaya — baatein, thodi si arguments, awkward pauses, beech mein gaps, aur woh ₹100 wala offer bhi mera naam jaanne ke liye.",
    },
    {
      type: "highlight",
      text: "Sach kahoon toh sabse zyada jo cheez yaad rehti hai, woh tumhara apna tareeka hai. Chhoti chhoti details notice ho jaana, aur woh tumhare classic nakhre jo tum maanti hi nahi ho ki hain.",
    },
    {
      type: "paragraph",
      text: "Har cheez ka perfect hona zaroori nahi hota. Kabhi thoda silence hota hai, kabhi thodi si misunderstanding, par phir bhi kuch memories bina kisi pressure ke khaas lagti hain. Tumhe kabhi overthink karne ki zaroorat nahi hai ki tum kaisi lagti ho — tum jaisi ho, waise hi bilkul theek ho.",
    },
    {
      type: "closing",
      text: "Yeh chhota sa gift bas isliye banaya kyunki mera mann tha. Koi expectation nahi hai, bas dil se chahta hoon ki aane wala saal tumhare liye khushi, achhe experiences aur aisi cheezein laaye jinpe tumhe khud pe proud feel ho.",
    },
    {
      type: "signoff",
      text: "Happy Birthday, Shruti.",
    },
  ],
};
