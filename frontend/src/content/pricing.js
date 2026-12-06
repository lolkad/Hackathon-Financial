// PLACEHOLDER pricing, shown on the landing page, before upload and in the lawyer help box.
// The amounts are examples, not a team decision, and payments are not built: everything is free
// in the prototype, and the UI says so. Change the numbers here only; every screen reads this file.
// Lawyer wording must be approved by a Hungarian lawyer before launch.
export default {
  pilotNote: 'Example prices. Payments are not switched on yet: everything is free while we test.',
  total: 'One flat price per contract. You see the total before you pay. No subscription.',
  plans: [
    {
      id: 'preview',
      name: 'Free preview',
      price: '0 Ft',
      per: 'every contract',
      items: ['Overall risk and the main flags', 'Real loan cost (THM) against the legal cap', 'See exactly what the AI received'],
    },
    {
      id: 'report',
      name: 'Full report',
      price: '4,990 Ft',
      per: 'per contract',
      featured: true,
      items: ['Every flag with a verified quote from the law', 'Questions to ask before you sign', 'Complaint letter and dispute tracking'],
    },
    {
      id: 'lawyer',
      name: 'Lawyer help',
      price: 'from 19,900 Ft',
      per: 'fixed price',
      planned: true,
      items: ['A Hungarian lawyer reads your report', 'Asks for changes or handles the dispute for you', 'Price agreed before any work starts'],
    },
  ],
  // The 3 steps of the planned lawyer service (Results page, "Where to get help").
  lawyerSteps: ['Share your report, only with your consent', 'Get a fixed price before any work starts', 'The lawyer negotiates or disputes for you'],
}
