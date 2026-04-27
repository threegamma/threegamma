import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add content column
  await db.schema
    .alterTable("legal_document_versions")
    .addColumn("content", "text", (col) => col.notNull().defaultTo(""))
    .execute();

  // Drop old check constraint, rename doc_type, add new constraint
  await sql`ALTER TABLE legal_document_versions DROP CONSTRAINT legal_document_versions_doc_type_check`.execute(
    db,
  );

  await db
    .updateTable("legal_document_versions")
    .set({ doc_type: "privacy" })
    .where("doc_type", "=", "privacyPolicy")
    .execute();

  await sql`ALTER TABLE legal_document_versions ADD CONSTRAINT legal_document_versions_doc_type_check CHECK (doc_type IN ('tos', 'privacy'))`.execute(
    db,
  );

  // Drop document_url (content is now served from the content column)
  await db.schema.alterTable("legal_document_versions").dropColumn("document_url").execute();

  // Replace doc_type PK with serial id to support version history
  await sql`ALTER TABLE legal_document_versions DROP CONSTRAINT legal_document_versions_pkey`.execute(
    db,
  );
  await sql`ALTER TABLE legal_document_versions ADD COLUMN id SERIAL PRIMARY KEY`.execute(db);
  await sql`CREATE INDEX idx_legal_doc_type_effective_at ON legal_document_versions (doc_type, effective_at DESC)`.execute(
    db,
  );

  // Migrate user accepted versions from date strings to legal doc IDs
  await sql`
    UPDATE "user" SET tos_accepted_version = (
      SELECT id::text FROM legal_document_versions WHERE doc_type = 'tos' ORDER BY effective_at DESC LIMIT 1
    ) WHERE tos_accepted_version IS NOT NULL`.execute(db);
  await sql`
    UPDATE "user" SET privacy_policy_accepted_version = (
      SELECT id::text FROM legal_document_versions WHERE doc_type = 'privacy' ORDER BY effective_at DESC LIMIT 1
    ) WHERE privacy_policy_accepted_version IS NOT NULL`.execute(db);

  // Drop current_version (id is now the version identifier)
  await db.schema.alterTable("legal_document_versions").dropColumn("current_version").execute();

  // Seed initial content
  const tosContent = `# Fifth Door Terms of Service

**Last Updated:** April 13, 2026

Please read these Terms of Service (the "Terms") and our Privacy Notice[](https://fifthdoor.com/privacy) ("Privacy Notice") carefully because they govern your: (i) use of the website located at: https://fifthdoor.com/  (the "Site"), (ii) use of our platform that enables the creation of mini-games with no coding knowledge required and which are then hosted on the Site; (iii) playing of the mini-games hosted on the Site; and (iv) use of the corresponding mobile application ("App") which may be offered by Fifth Door, Inc. ("Fifth Door"). To make these Terms easier to read, the Site, our services and App are collectively called the "Services."

**IMPORTANT NOTICE REGARDING ARBITRATION FOR U.S. CUSTOMERS:** WHEN YOU AGREE TO THESE TERMS YOU ARE AGREEING (WITH LIMITED EXCEPTION) TO RESOLVE ANY DISPUTE BETWEEN YOU AND FIFTH DOOR THROUGH BINDING, INDIVIDUAL ARBITRATION RATHER THAN IN COURT. PLEASE REVIEW CAREFULLY SECTION 17 "DISPUTE RESOLUTION" BELOW FOR DETAILS REGARDING ARBITRATION.

## 1. Agreement to Terms

By using our Services, you agree to be bound by these Terms. If you don\\'t agree to be bound by these Terms, do not use the Services.

## 2. Privacy Notice

Please review our Privacy Notice, which also governs your use of the Services, for information on how we collect, use and share your information.

## 3. Changes to these Terms or the Services

We may update the Terms from time to time in our sole discretion. If we do, we\\'ll let you know by posting the updated Terms on the Site, to the App and/or may also send other communications. It\\'s important that you review the Terms whenever we update them or you use the Services. If you continue to use the Services after we have posted updated Terms it means that you accept and agree to the changes. If you don\\'t agree to be bound by the changes, you may not use the Services anymore. Because our Services are evolving over time we may change or discontinue all or any part of the Services, at any time and without notice, at our sole discretion.

## 4. Who May Use the Services?

You may use the Services only if you are 13 years or older and capable of forming a binding contract with Fifth Door, and not otherwise barred from using the Services under applicable law.

## 5. Feedback

We appreciate feedback, comments, ideas, proposals and suggestions for improvements to the Services ("Feedback"). If you choose to submit Feedback, you agree that we are free to use it without any restriction or compensation to you.

## 6. Use of Services: Free and Paid For Services

### 1. Registration and Your Information

In order to use the Services, you may have the ability to create an account or similar profile to use ("Account"). We may also allow you to create an Account through your account with certain third-party services such as Facebook, Apple, Google or Twitter (each, an "SNS Account"). If you choose the SNS Account option, we\\'ll create your Account by extracting from your SNS Account certain personal information such as your name and email address and other personal information that your privacy settings on the SNS Account permit us to access. You agree that you won\\'t misrepresent your identity, use any other person\\'s image, likeness or identity, or otherwise provide any deceptive or misleading profile information or images in connection with the creation and use of your Account.

### 2. Accuracy of Account Information

It\\'s important that you provide us with accurate, complete and up-to-date information for your Account, and you agree to update such information to keep it accurate, complete and up to date. If you don\\'t, we might have to suspend or terminate your Account. You agree that you won\\'t disclose your Account password to anyone and will use all reasonable means to secure your Account password and associated login credentials. You agree to notify us immediately of any unauthorized use of your Account, and you agree not to share your Account with any other person or otherwise permit any other person to use your Account, even on a temporary basis. You\\'re responsible for all activities that occur under your Account, whether or not you know about them. We may take actions we deem reasonably necessary to prevent fraud and abuse, including placing restrictions on user accounts or on the amount of content that can be accessed from the Platform at any one time.

### 3. Free; Paid Versions

We may offer some of the Services for free and others that require payment. If you use the Services that we offer for free, you may only use the Services and any User Content you create for your personal, non-commercial purposes. Any commercial use of the Services or User Content created using the free version, including internal business use, distribution, sale, or other monetization, is strictly prohibited. For the pricing terms for the Services for which we charge services, please visit our pricing page, as may be posted and updated from time to time at: https://fifthdoor.com/pricing.

### 4. One-Time Payments and Subscriptions

If we require payment of a fee for use of the Services (or certain portions thereof) you agree to pay such fees. We may give you the option of making one-time payments on a transaction-by-transaction basis ("One-Time Payment(s)") or purchasing a subscription ("Subscription") for such use. Whether you make a One-Time Payment(s) or purchase a Subscription (each, a "Transaction"), you expressly authorize us (or our third-party payment processor) to charge you for such Transaction. We may ask you to supply additional information relevant to your Transaction, including your credit card number, the expiration date of your credit card and your email and postal addresses for billing and notification (such information, "Payment Information"). You represent and warrant that you have the legal right to use all payment method(s) represented by any such Payment Information. When you initiate a Transaction, you authorize us to provide your Payment Information to third parties so we can complete your Transaction and to charge your payment method for the type of Transaction you have selected (plus any applicable taxes and other charges). You may need to provide additional information to verify your identity before completing your Transaction (such information is included within the definition of Payment Information). By initiating a Transaction, you agree to the pricing, payment and billing policies applicable to such fees and charges, as posted or otherwise communicated to you. All payments for Transactions are non-refundable and non-transferable except as expressly provided in these Terms. All fees and applicable taxes, if any, are payable in United States dollars.

### 5. Subscriptions

If you purchase a Subscription, you will be charged on a monthly or annual basis for the Subscription fees, plus any applicable taxes, and other charges ("Subscription Fee"), at the beginning of your Subscription and each year thereafter, at the then-current Subscription Fee. BY PURCHASING A SUBSCRIPTION, YOU AUTHORIZE FIFTH DOOR TO INITIATE RECURRING NON-REFUNDABLE PAYMENTS AS SET FORTH BELOW. If you purchase a Subscription, we (or our third-party payment processor) will automatically charge you each year on the anniversary of the commencement of your Subscription, using the Payment Information you have provided until you cancel your Subscription. If you purchase an annual subscription, no less than thirty (30) days and no more than forty (40) days before your Subscription term ends, or otherwise in accordance with applicable law, Fifth Door will send you a reminder with the then-current Subscription Fee. By agreeing to these Terms and electing to purchase a Subscription, you acknowledge that your Subscription has recurring payment features and you accept responsibility for all recurring payment obligations prior to cancellation of your Subscription by you or Fifth Door. Your Subscription continues until cancelled by you or we terminate your access to or use of the Services or Subscription in accordance with these Terms.

### 6. Cancelling One-Time Payment or Subscription

YOUR PURCHASE IS FINAL AND YOU WILL NOT BE ABLE TO CANCEL THE PURCHASE AND/OR RECEIVE A REFUND OF YOUR ONE-TIME PAYMENT OR SUBSCRIPTION FEE AT ANY TIME. But if something unexpected happens in the course of completing a Transaction, we reserve the right to cancel your Transaction for any reason; if we cancel your Transaction we\\'ll refund any payment you have already remitted to us for such Transaction. Without limiting the foregoing, you may cancel your Subscription at any time, but please note that such cancellation will be effective at the end of the then-current Subscription period. EXCEPT AS SET FORTH ABOVE WITH RESPECT TO YOUR INITIAL SUBSCRIPTION PURCHASE, YOU WILL NOT RECEIVE A REFUND OF ANY PORTION OF THE SUBSCRIPTION FEE PAID FOR THE THEN CURRENT SUBSCRIPTION PERIOD AT THE TIME OF CANCELLATION. To cancel, you can send an email to accounts@fifthdoor.com. You will be responsible for all Subscription Fees (plus any applicable taxes and other charges) incurred for the then-current Subscription period. If you cancel, your right to use the Services will continue until the end of your then current Subscription period and will then terminate without further charges.

## 7. Your Content / Mini-games

### 1. Posting Content

Our Services may allow you to generate, store or share mini-games and other content such as text (in posts or communications with others), files, documents, graphics, images, music, software, audio and video. Anything (other than Feedback) that you post or otherwise make available through the Services is referred to as "User Content". Fifth Door does not claim any ownership rights in any User Content and nothing in these Terms will be deemed to restrict any rights that you may have to your User Content, except as set forth below.

### 2. Permissions to Your User Content

By making any User Content available through the Services you hereby grant to Fifth Door a non-exclusive, transferable, worldwide, royalty-free license, with the right to sublicense, to use, copy, modify, create derivative works based upon, distribute, publicly display, and publicly perform your User Content in connection with operating and providing the Services. You further acknowledge and agree that Fifth Door may combine or aggregate User Content with data from other users to create aggregated and/or deidentified so that it cannot reasonably be used to identify an individual person or organization ("Anonymized Data"), and may retain, use, disclose, license, sell, or otherwise provide such Anonymized Data to third parties, including but not limited to artificial intelligence research organizations and commercial model developers, for any purpose, including training, developing, evaluating, or validating machine learning models. Fifth Door may transfer User Content, Anonymized Data or telemetry, logs, model traces, and other technical or analytical information generated by your use of the Services to its own or third-party AI providers and research partners for these purposes. You waive any claim to royalties or other remuneration in connection with such use.

### 3. Your Responsibility for User Content

You are solely responsible for all your User Content. You represent and warrant that you have (and will have) all rights that are necessary to grant us the license rights in your User Content under these Terms. You represent and warrant that neither your User Content, nor your use and provision of your User Content to be made available through the Services, nor any use of your User Content by Fifth Door on or through the Services will infringe, misappropriate or violate a third party\\'s intellectual property rights, or rights of publicity or privacy, or result in the violation of any applicable law or regulation.

### 4. Removal of User Content

You may allow you to remove your User Content by specifically deleting it, or in the case of any of your mini-games, unpublishing the game for public view. You should know that in certain instances, some of your User Content (such as posts or comments you make) may not be completely removed and copies of your User Content may continue to exist on the Services. To the maximum extent permitted by law, we are not responsible or liable for the removal or deletion of (or the failure to remove or delete) any of your User Content.

### 5. AI Technology Disclosure

You acknowledge that certain features of the Services (including the creation of min-games) may utilize artificial intelligence (AI) technologies, including but not limited to application programming interfaces (APIs) provided by third-party AI providers. These AI technologies may be used to generate, process, or analyze content within the Services. Due to the probabilistic nature of machine learning and AI, outputs generated by these technologies may be inaccurate, incomplete, or otherwise unreliable. Fifth Door makes no representations or warranties as to the accuracy, completeness, or suitability of any AI-generated outputs. You are solely responsible for reviewing and verifying any AI-generated content before relying on or using it, and you should use human review prior to any such use.

### 6. Fifth Door\\'s Intellectual Property

We may make available through the Services content that is subject to intellectual property rights. We retain all rights to that content.

## 8. General Prohibitions and Fifth Door\\'s Enforcement Rights

You agree not to do any of the following:

1. Violate any of our community guidelines that we publish, or post, upload, publish, submit or transmit any User Content (including any mini-games) that: (i) infringes, misappropriates or violates a third party\\'s patent, copyright, trademark, trade secret, moral rights or other intellectual property rights, or rights of publicity or privacy; (ii) violates, or encourages any conduct that would violate, any applicable law or regulation or would give rise to civil liability; (iii) is fraudulent, false, misleading or deceptive; (iv) is defamatory, obscene, pornographic, vulgar or offensive; (v) promotes discrimination, bigotry, racism, hatred, harassment or harm against any individual or group; (vi) is violent or threatening or promotes violence or actions that are threatening to any person or entity; or (vii) promotes illegal or harmful activities or substances;

2. Use, display, mirror or frame the Services or any individual element within the Services, Fifth Door\\'s name, any Fifth Door trademark, logo or other proprietary information, or the layout and design of any page or form contained on a page, without Fifth Door\\'s express written consent;

3. Access, tamper with, or use non-public areas of the Services, Fifth Door\\'s computer systems, or the technical delivery systems of Fifth Door\\'s providers;

4. Attempt to probe, scan or test the vulnerability of any Fifth Door system or network or breach any security or authentication measures;

5. Avoid, bypass, remove, deactivate, impair, descramble or otherwise circumvent any technological measure implemented by Fifth Door or any of Fifth Door\\'s providers or any other third party (including another user) to protect the Services;

6. Attempt to access or search the Services or download content from the Services using any engine, software, tool, agent, device or mechanism (including spiders, robots, crawlers, data mining tools or the like) other than the software and/or search agents provided by Fifth Door or other generally available third-party web browsers;

7. Send any unsolicited or unauthorized advertising, promotional materials, email, junk mail, spam, chain letters or other form of solicitation;

8. Use any meta tags or other hidden text or metadata utilizing a Fifth Door trademark, logo URL or product name without Fifth Door\\'s express written consent;

9. Use the Services, or any portion thereof, for any commercial purpose or for the benefit of any third party or in any manner not permitted by these Terms;

10. Attempt to decipher, decompile, disassemble or reverse engineer any of the software used to provide the Services;

11. Interfere with, or attempt to interfere with, the access of any user, host or network, including, without limitation, sending a virus, overloading, flooding, spamming, or mail-bombing the Services;

12. Collect or store any personally identifiable information from the Services from other users of the Services without their express permission;

13. Impersonate or misrepresent your affiliation with any person or entity;

14. Violate any applicable law or regulation; or

15. Encourage or enable any other individual to do any of the foregoing.

Fifth Door is not obligated to monitor access to or use of the Services or to review or edit any content. However, we have the right to do so for the purpose of operating the Services, to ensure compliance with these Terms and to comply with applicable law or other legal requirements. We reserve the right, but are not obligated, to remove or disable access to any content, including User Content (and any of your mini-games hosted on the Services), at any time and without notice, including, but not limited to, if we, at our sole discretion, consider it objectionable or in violation of these Terms. We have the right to investigate violations of these Terms or conduct that affects the Services. We may also consult and cooperate with law enforcement authorities to prosecute users who violate the law.

## 9. DMCA/Copyright Policy

Fifth Door respects copyright law and expects its users to do the same. It is Fifth Door\\'s policy to terminate in appropriate circumstances account holders who repeatedly infringe or are believed to be repeatedly infringing the rights of copyright holders. Please see Fifth Door\\'s Copyright and IP Policy at https://fifthdoor.com/dmca, for further information.

## 10. Links to Third Party Websites or Resources

The Services (including the App) may allow you to access third-party websites or other resources. We provide access only as a convenience and are not responsible for the content, products or services on or available from those resources or links displayed on such websites. You acknowledge sole responsibility for and assume all risk arising from, your use of any third-party resources.

## 11. Beta Services

From time to time, Fifth Door may make available certain features, services, or functionality labeled or designated as alpha, beta, preview, pre-release, or similar ("Beta Services"). Beta Services are provided solely for evaluation and testing purposes, and may be modified or discontinued at Fifth Door\\'s sole discretion. Beta Services are provided "AS IS," "AS AVAILABLE," with all faults, and without any warranty of any kind, whether express, implied, statutory, or otherwise, including any warranties of merchantability, fitness for a particular purpose, or non-infringement. Fifth Door does not guarantee that Beta Services will be free of defects or errors, or that they will become generally available. To the maximum extent permitted by law, Fifth Door\\'s total cumulative liability for any and all claims arising from or relating to the Beta Services shall not exceed fifty dollars ($50).

## 12. Rights and Terms for Apps

### 1. App License

If you comply with these Terms, Fifth Door grants to you a limited non-exclusive, non-transferable license, with no right to sublicense, to download and install the App, when and if Fifth Door makes such available, on your personal computers, mobile handsets, tablets, wearable devices, and/or other devices and to run the App solely for your own personal non-commercial purposes. Except as expressly permitted in these Terms, you may not: (i) copy, modify or create derivative works based on the App; (ii) distribute, transfer, sublicense, lease, lend or rent the App to any third party; (iii) reverse engineer, decompile or disassemble the App (unless applicable law permits, despite this limitation); or (iv) make the functionality of the App available to multiple users through any means.

### 2. Additional Information: Apple App Store

This Section 8(b) applies to any App that you acquire from the Apple App Store or use on an iOS device. Apple has no obligation to furnish any maintenance and support services with respect to the App. In the event of any failure of the App to conform to any applicable warranty, you may notify Apple, and Apple will refund the App purchase price to you (if applicable) and, to the maximum extent permitted by applicable law, Apple will have no other warranty obligation whatsoever with respect to the App. Apple is not responsible for addressing any claims by you or any third party relating to the App or your possession and use of it, including, but not limited to: (i) product liability claims; (ii) any claim that the App fails to conform to any applicable legal or regulatory requirement; and (iii) claims arising under consumer protection or similar legislation. Apple is not responsible for the investigation, defense, settlement and discharge of any third-party claim that your possession and use of the App infringe that third party\\'s intellectual property rights. Apple and its subsidiaries are third-party beneficiaries of these Terms, and upon your acceptance of the Terms, Apple will have the right (and will be deemed to have accepted the right) to enforce these Terms against you as a third-party beneficiary thereof. You represent and warrant that (i) you are not located in a country that is subject to a U.S. Government embargo, or that has been designated by the U.S. Government as a terrorist-supporting country; and (ii) you are not listed on any U.S. Government list of prohibited or restricted parties. You must also comply with any applicable third-party terms of service when using the App.

## 13. Termination

We may suspend or terminate your access to and use of the Services, including suspending access to or terminating your account, at our sole discretion, at any time and without notice to you. You may cancel your account at any time by sending us an email at accounts@fifthdoor.com. Upon any termination, discontinuation or cancellation of the Services or your account, the following Sections will survive: 7(b), 7(c), 7(e), 13, 14, 15, 16, 17, 18 and 19.

## 14. Warranty Disclaimers

THE SERVICES ARE PROVIDED "AS IS," WITHOUT WARRANTY OF ANY KIND. WITHOUT LIMITING THE FOREGOING, WE EXPLICITLY DISCLAIM ANY IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, QUIET ENJOYMENT AND NON-INFRINGEMENT, AND ANY WARRANTIES ARISING OUT OF COURSE OF DEALING OR USAGE OF TRADE. We make no warranty that the Services will meet your requirements or be available on an uninterrupted, secure, or error-free basis. We make no warranty regarding the quality, accuracy, timeliness, truthfulness, completeness or reliability of any information or content on the Services.

## 15. Indemnity

You will indemnify and hold Fifth Door and its officers, directors, employees and agents harmless from and against any claims, disputes, demands, liabilities, damages, losses, and costs and expenses, including, without limitation, reasonable legal and accounting fees, arising out of or in any way connected with (a) your access to or use of the Services, (b) your User Content, including any claim that your User Content infringes, misappropriates, or otherwise violates any third party\\'s intellectual property rights, including but not limited to copyright, trademark, trade secret, or rights of publicity or privacy, or (c) your violation of these Terms.

## 16. Limitation of Liability

### 1.

TO THE MAXIMUM EXTENT PERMITTED BY LAW, NEITHER Fifth Door NOR ITS SERVICE PROVIDERS INVOLVED IN CREATING, PRODUCING, OR DELIVERING THE SERVICES WILL BE LIABLE FOR ANY INCIDENTAL, SPECIAL, EXEMPLARY OR CONSEQUENTIAL DAMAGES, OR DAMAGES FOR LOST PROFITS, LOST REVENUES, LOST SAVINGS, LOST BUSINESS OPPORTUNITY, LOSS OF DATA OR GOODWILL, SERVICE INTERRUPTION, COMPUTER DAMAGE OR SYSTEM FAILURE OR THE COST OF SUBSTITUTE SERVICES OF ANY KIND ARISING OUT OF OR IN CONNECTION WITH THESE TERMS OR FROM THE USE OF OR INABILITY TO USE THE SERVICES, WHETHER BASED ON WARRANTY, CONTRACT, TORT (INCLUDING NEGLIGENCE), PRODUCT LIABILITY OR ANY OTHER LEGAL THEORY, AND WHETHER OR NOT Fifth Door OR ITS SERVICE PROVIDERS HAVE BEEN INFORMED OF THE POSSIBILITY OF SUCH DAMAGE, EVEN IF A LIMITED REMEDY SET FORTH HEREIN IS FOUND TO HAVE FAILED OF ITS ESSENTIAL PURPOSE.

### 2.

TO THE MAXIMUM EXTENT PERMITTED BY LAW, IN NO EVENT WILL FIFTH DOOR\\'S TOTAL CUMULATIVE LIABILITY TO YOU ARISING FROM ALL CLAIMS UNDER OR RELATED TO THESE TERMS OR FROM THE USE OF OR INABILITY TO USE THE SERVICES EXCEED THE AMOUNTS ACTUAL PAID BY YOU OR ARE PAYABLE BY YOU TO Fifth Door FOR USE OF THE SERVICES, PROVIDED THAT IN NO EVENT WILL Fifth Door\\'S TOTAL CUMULATIVE LIABILITY FOR ALL CLAIMS MADE UNDER OR RELATED TO THIS AGREEMENT EXCEED TWO HUNDRED DOLLARS $200.00.

### 3.

THE EXCLUSIONS AND LIMITATIONS OF DAMAGES SET FORTH ABOVE ARE FUNDAMENTAL ELEMENTS OF THE BASIS OF THE BARGAIN BETWEEN Fifth Door AND YOU.

## 17. Governing Law and Forum Choice

These Terms and any action related thereto will be governed by the Federal Arbitration Act, federal arbitration law, and the laws of the State of California, without regard to its conflict of laws provisions. Except as otherwise expressly set forth in Section 17 "Dispute Resolution," the exclusive jurisdiction for all Disputes (defined below) that you and Fifth Door are not required to arbitrate will be the state and federal courts located in the San Francisco County, and you and Fifth Door each waive any objection to jurisdiction and venue in such courts.

## 18. Dispute Resolution

### 1. Mandatory Arbitration of Disputes

We each agree that any dispute, claim or controversy arising out of or relating to these Terms or the breach, termination, enforcement, interpretation or validity thereof or the use of the Services (collectively, "Disputes") will be resolved solely by binding, individual arbitration and not in a class, representative or consolidated action or proceeding. You and Fifth Door agree that the U.S. Federal Arbitration Act governs the interpretation and enforcement of these Terms, and that you and Fifth Door are each waiving the right to a trial by jury or to participate in a class action. This arbitration provision shall survive termination of these Terms.

### 2. Exceptions

As limited exceptions to Section 17(a) above: (i) we both may seek to resolve a Dispute in small claims court if it qualifies; and (ii) we each retain the right to seek injunctive or other equitable relief from a court to prevent (or enjoin) the infringement or misappropriation of our intellectual property rights.

### 3. Conducting Arbitration and Arbitration Rules

The arbitration will be conducted by the American Arbitration Association ("AAA") under its Consumer Arbitration Rules (the "AAA Rules") then in effect, except as modified by these Terms. The AAA Rules are available at www.adr.org or by calling 1-800-778-7879. A party who wishes to start arbitration must submit a written Demand for Arbitration to AAA and give notice to the other party as specified in the AAA Rules. The AAA provides a form Demand for Arbitration at www.adr.org.

Any arbitration hearings will take place in the county (or parish) where you live, unless we both agree to a different location. The parties agree that the arbitrator shall have exclusive authority to decide all issues relating to the interpretation, applicability, enforceability and scope of this arbitration agreement.

### 4. Arbitration Costs

Payment of all filing, administration and arbitrator fees will be governed by the AAA Rules, and we won\\'t seek to recover the administration and arbitrator fees we are responsible for paying, unless the arbitrator finds your Dispute frivolous. If we prevail in arbitration we\\'ll pay all of our attorneys\\' fees and costs and won\\'t seek to recover them from you. If you prevail in arbitration you will be entitled to an award of attorneys\\' fees and expenses to the extent provided under applicable law.

### 5. Injunctive and Declaratory Relief

Except as provided in Section 17(b) above, the arbitrator shall determine all issues of liability on the merits of any claim asserted by either party and may award declaratory or injunctive relief only in favor of the individual party seeking relief and only to the extent necessary to provide relief warranted by that party\\'s individual claim. To the extent that you or we prevail on a claim and seek public injunctive relief (that is, injunctive relief that has the primary purpose and effect of prohibiting unlawful acts that threaten future injury to the public), the entitlement to and extent of such relief must be litigated in a civil court of competent jurisdiction and not in arbitration. The parties agree that litigation of any issues of public injunctive relief shall be stayed pending the outcome of the merits of any individual claims in arbitration.

### 6. Class Action Waiver

YOU AND FIFTH DOOR AGREE THAT EACH MAY BRING CLAIMS AGAINST THE OTHER ONLY IN YOUR OR ITS INDIVIDUAL CAPACITY, AND NOT AS A PLAINTIFF OR CLASS MEMBER IN ANY PURPORTED CLASS OR REPRESENTATIVE PROCEEDING. Further, if the parties\\' Dispute is resolved through arbitration, the arbitrator may not consolidate another person\\'s claims with your claims, and may not otherwise preside over any form of a representative or class proceeding. If this specific provision is found to be unenforceable, then the entirety of this Dispute Resolution section shall be null and void.

### 7. Severability

With the exception of any of the provisions in Section 17(f) of these Terms ("Class Action Waiver"), if an arbitrator or court of competent jurisdiction decides that any part of these Terms is invalid or unenforceable, the other parts of these Terms will still apply.

## 19. General Terms

### 1. Reservation of Rights

Fifth Door and its licensors exclusively own all right, title and interest in and to the Services, including all associated intellectual property rights. You acknowledge that the Services are protected by copyright, trademark, and other laws of the United States and foreign countries. You agree not to remove, alter or obscure any copyright, trademark, service mark or other proprietary rights notices incorporated in or accompanying the Services.

### 2. Entire Agreement

These Terms constitute the entire and exclusive understanding and agreement between Fifth Door and you regarding the Services, and these Terms supersede and replace all prior oral or written understandings or agreements between Fifth Door and you regarding the Services. If any provision of these Terms is held invalid or unenforceable by an arbitrator or a court of competent jurisdiction, that provision will be enforced to the maximum extent permissible and the other provisions of these Terms will remain in full force and effect. Except where provided by applicable law in your jurisdiction, you may not assign or transfer these Terms, by operation of law or otherwise, without Fifth Door\\'s prior written consent. Any attempt by you to assign or transfer these Terms absent our consent or your statutory right, without such consent, will be null. Fifth Door may freely assign or transfer these Terms without restriction. Subject to the foregoing, these Terms will bind and inure to the benefit of the parties, their successors and permitted assigns.

### 3. Notices

Any notices or other communications provided by Fifth Door under these Terms will be given: (i) via email; or (ii) by posting to the Services. For notices made by email, the date of receipt will be deemed the date on which such notice is transmitted.

### 4. Waiver of Rights

Fifth Door\\'s failure to enforce any right or provision of these Terms will not be considered a waiver of such right or provision. The waiver of any such right or provision will be effective only if in writing and signed by a duly authorized representative of Fifth Door. Except as expressly set forth in these Terms, the exercise by either party of any of its remedies under these Terms will be without prejudice to its other remedies under these Terms or otherwise.

## 20. Contact Information

If you have any questions about these Terms or the Services, please contact Fifth Door at accounts@fifthdoor.com.`;

  const privacyContent = `# Fifth Door Privacy Notice

**Last Updated:** Apr 12, 2026

This Privacy Notice applies to the processing of personal information by Fifth Door, Inc. ("Fifth Door," "we," "us," or "our") including on our website available at https://fifthdoor.com/, our mobile application, and our other online or offline offerings that link to, or are otherwise subject to, this Privacy Notice (collectively, the "Services").

## 1. UPDATES TO THIS PRIVACY NOTICE

We may update this Privacy Notice from time to time in our sole discretion. If we do, we\\'ll let you know by posting the updated Privacy Notice on our website, and we may also send other communications.

## 2. PERSONAL INFORMATION WE COLLECT

We collect personal information that you provide to us, personal information we collect automatically when you use the Services, and personal information from third-party sources, as described below.

### 1. Personal Information You Provide to Us Directly

We may collect personal information that you provide to us.

- **Account Information.** We may collect personal information in connection with the creation or administration of your account. This personal information may include, but is not limited to, your name, profile photo, username, email address, and other information you store with your account.

- **Purchases or Transactions.** We and our service providers may collect personal information and details associated with your purchases or transactions on the Services, including payment information. Any payments made via our Services are processed by third-party payment processors. We do not directly collect or store any payment card information entered through our Services, but we may receive information associated with your payment card information (e.g., your billing details).

- **Your Communications with Us.** We, and our service providers, may collect the information you communicate to us, such as through email.

- **Surveys.** We may contact you to participate in surveys. If you decide to participate, we may collect personal information from you in connection with the surveys.

- **Interactive Features.** We and others who use our Services may collect personal information that you submit or make available through our interactive features (e.g., messaging features, Discord, Feedback feature, commenting functionalities, forums, blogs, and social media pages). Any information you provide using the public sharing features of the Services will be considered "public."

- **Friends\\' Information.** When you use the "Friends" feature on the Services, we collect information about your friend connections, including incoming and outgoing friend requests, your friends\\' list, and any referral codes or links you generate or use. When you generate a referral code to share with others, the code is associated with your account. If another user enters your referral code or clicks on a referral link, your username and any public profile information you have chosen to share may be disclosed to that user. Similarly, when you enter another user\\'s referral code, their username and public profile information may be disclosed to you.

- **User Content.** We may collect personal information that you provide when you generate, store or share mini-games and other content such as text (in posts or communications with others), files, documents, graphics, images, music, software, audio and video. Anything (other than Feedback) that you post or otherwise make available through the Services is referred to as "User Content". When you publish a game on the Services, other users may view your username and interact with your game content. If you generate a game, you do not receive any personal information about users who play such games, other than publicly displayed usernames and game statistics.

- **Sweepstakes or Contests.** We may collect personal information you provide for any sweepstakes or contests that we offer. In some jurisdictions, we are required to publicly share information of sweepstakes and contest winners.

- **Conferences, Trade Shows, and Other Events.** We may collect personal information from individuals when we attend or host conferences, trade shows, and other events.

- **Business Development and Strategic Partnerships.** We may collect personal information from individuals and third parties to assess and pursue potential business opportunities.

- **Job Applications.** If you apply for a job with us, we will collect any personal information you provide in connection with your application, such as your contact information and resume or CV.

### 2. Personal Information Collected Automatically

We may collect personal information automatically when you use the Services.

- **Device Information.** We may collect personal information about your device, such as type of model and make of your device, your Internet protocol (IP) address, user settings, cookie identifiers, other unique identifiers, browser or device information, Internet service provider, and location information (including, as applicable, an approximate location derived from the IP address and precise geo-location information).

- **Usage Information.** We may collect personal information about your use of the Services, such as the pages that you visit, number of users that can play, items that you search for, the types of content you interact with, information about the links you click, the frequency and duration of your activities, and other information about how you use the Services.

- **Cookie Notice (and Other Technologies).** We, as well as third parties, may use cookies, pixel tags, and other technologies ("Technologies") to automatically collect personal information through your use of the Services.

  - **Cookies.** Cookies are small text files stored in device browsers.

  - **Pixel Tags/Web Beacons.** A pixel tag (also known as a web beacon) is a piece of code embedded in the Services that collects personal information about use of or engagement with the Services. The use of a pixel tag allows us to record, for example, that a user has visited a particular web page or clicked on a particular advertisement. We may also include web beacons in emails to understand whether messages have been opened, acted on, or forwarded.

See "Your Privacy Choices and Rights" below to understand your choices regarding these Technologies.

### 3. Personal Information Collected from Third Parties

We may collect personal information about you from third parties. For example, if you access the Services using a third-party website, application, service, products, or technology (each a "Third-Party Service"), we may collect personal information about you from that Third-Party Service that you have made available via your privacy settings. In addition, users of the Services may upload or otherwise provide personal information about others. Please note that if you choose to make your profile public, other Fifth Door users will be able to view your profile information. You may choose to keep your profile private through your account settings.

## 3. HOW WE USE PERSONAL INFORMATION

We use personal information for a variety of business purposes, including to provide the Services, for administrative purposes, and to provide you with marketing materials, as described below.

### 1. Provide the Services

We use personal information to provide the Services, such as:

- Providing access to certain areas, functionalities, and features of the Services;
- Communicating with you;
- Answering requests;
- Sharing personal information with third parties as needed to provide the Services; and
- Processing your financial information and other payment methods.

**EU/UK GDPR Lawful Bases:** If the EU GDPR or the UK GDPR applies to our processing of personal information under this section, our lawful bases may include performance of a contract, legitimate interest, consent, and/or compliance with legal obligations.

### 2. Improve the Services and Develop New Products and Services

We use personal information to improve the Services and to develop new products and services, such as:

- Developing, training, and fine-tuning models, algorithms, and artificial intelligence technologies; and
- Improving, upgrading, or enhancing the Services.

**EU/UK GDPR Lawful Bases:** If the EU GDPR or the UK GDPR applies to our processing of personal information under this section, our lawful bases may include performance of a contract, legitimate interest, consent, and/or compliance with legal obligations.

### 3. Operate Our Business

We use personal information to operate our business, such as:

- Pursuing our legitimate interests such as direct marketing, research and development (including marketing research), network and information security, and fraud prevention;
- Carrying out analytics;
- Creating de-identified and/or aggregated information;
- Processing applications if you apply for a job we post on our Services;
- Allowing you to register for events;
- Enforcing our agreements and policies; and
- Carrying out activities that are required to comply with our legal obligations.

**EU/UK GDPR Lawful Bases:** If the EU GDPR or the UK GDPR applies to our processing of personal information under this section, our lawful bases may include performance of a contract, legitimate interest, consent, and/or compliance with legal obligations.

### 4. Marketing

We may use personal information in connection with our marketing activities including to tailor and provide you with marketing communications, promotions, and offers that may interest you.

**EU/UK GDPR Lawful Bases:** If the EU GDPR or the UK GDPR applies to our processing of personal information under this section, our lawful bases may include legitimate interest and/or consent.

### 5. With Your Consent or Direction

We may use personal information: (i) for other purposes that are clearly disclosed to you at the time you provide the personal information, (ii) with your consent, or (iii) as otherwise directed by you.

**EU/UK GDPR Lawful Bases:** If the EU GDPR or the UK GDPR applies to our processing of personal information under this section, our lawful bases may include performance of a contract, legitimate interest, and/or consent.

### 6. Automated Decision-Making

We may engage in automated decision-making, including profiling.

**EU/UK GDPR Lawful Bases:** If the EU GDPR or the UK GDPR applies to our processing of personal information under this section, our lawful bases may include performance of a contract, legitimate interest, consent, and/or compliance with legal obligations.

## 4. HOW WE SHARE PERSONAL INFORMATION

We share personal information with third parties for a variety of business purposes, including to provide the Services, to protect us or others, or in connection with a major business transaction such as a merger, sale, or asset transfer, as described below.

### 1. Disclosures to Provide the Services

We may share any of the personal information we collect with the categories of third parties described below.

- **Service Providers.** We may share personal information with service providers that assist us with the provision of the Services. This may include, but is not limited to, service providers that provide us with hosting services, customer service, AI or machine learning services, analytics, marketing services, IT support, and related services. In addition, personal information and chat communications may be shared with service providers that help provide our chat features.

  Some of the service providers we may use include:

  - **Google Analytics.** For more information about how Google uses your personal information, please visit Google Analytics\\' Privacy Policy. To learn more about how to opt out of Google Analytics\\' use of your personal information, please click here.

- **Other Users You Share or Interact With.** The Services may allow Fifth Door users to share personal information or interact with other users of the Services. When you publish a game, other users may see your username and interact with your game. When you use the friends feature, your username and public profile information may be shared with users who accept your friend request, enter your referral code, or click on the referral link.

- **Third-Party Services You Share or Interact With.** The Services may link to or allow you to interface with, interact with, share information with, direct us to share information with, access, and/or use a Third-Party Service.

  Any personal information shared with a Third-Party Service will be subject to the Third-Party Service\\'s privacy policy. We are not responsible for the processing of personal information by Third-Party Services.

- **Business Partners.** We may share your personal information with business partners we work with to provide you with a product or service you have requested. We may also share your personal information with business partners with whom we jointly offer products or services.

  Once your personal information is shared with our business partner, it will also be subject to our business partner\\'s privacy policy. We are not responsible for the processing of personal information by our business partners.

- **Affiliates.** We may share your personal information with our corporate affiliates.

- **Advertising Partners.** We may share your personal information with third-party advertising partners. These third-party advertising partners may set Technologies on our Services to collect personal information regarding your activities and your device (e.g., IP address, cookie identifiers, page(s) visited, location, time of day). These advertising partners may use this personal information (and similar information collected from other services) to tailor and deliver personalized ads to you when you visit digital properties within their networks. This practice is commonly referred to as "interest-based advertising," "personalized advertising," or "targeted advertising."

### 2. Disclosures to Protect Us or Others

We may share your personal information and related information with external parties if we, in good faith, believe doing so is required or appropriate to comply with law enforcement requests, national security requests, or other government requests; comply with legal process, such as a court order or subpoena; protect your, our, or others\\' rights, property, or safety; enforce our policies or contracts; collect amounts owed to us; or assist with an investigation or prosecution of suspected or actual unauthorized or illegal activity.

### 3. Disclosure in the Event of Merger, Sale, or Other Asset Transfers

If we are involved in a merger, acquisition, financing, reorganization, bankruptcy, receivership, purchase or sale of assets, transition of service to another provider, or other similar corporate transaction, your personal information may be shared, sold, or transferred as part of such a transaction.

## 5. YOUR PRIVACY CHOICES AND RIGHTS

**Your Privacy Choices.** The privacy choices you may have about your personal information are described below.

- **Email Communications.** If you receive an unwanted email from us, you can use the unsubscribe functionality found at the bottom of the email to opt out of receiving future emails. Note that you will not be able to opt out of certain communications (e.g., communications regarding the Services or updates to this Privacy Notice).

- **Mobile Devices.** We may send you push notifications through our mobile application. You may opt out of receiving these push notifications by changing the settings on your mobile device. With your consent, we may also collect precise location-based information via our mobile application. You may opt out of this collection by changing the settings on your mobile device. To request deletion of your account, please use the standard deletion functionality available via the Services or contact us using the information set forth in "Contact Us" below.

- **"Do Not Track."** Do Not Track ("DNT") is a privacy preference that users can set in certain web browsers. Please note that we do not respond to or honor DNT signals or similar mechanisms transmitted by web browsers.

- **Cookies.** You may stop or restrict the placement of Technologies on your device or remove them by adjusting your preferences as your browser or device permits. However, if you adjust your preferences, the Services may not work properly.

  Please note that cookie-based opt-outs are not effective on mobile applications. However, you may opt out of certain tracking on some mobile applications by following the instructions for Android, iOS, and other mobile operating systems.

  The online advertising industry also provides mechanisms that may allow you to opt out of receiving targeted ads from organizations that participate in self-regulatory programs. To learn more, visit the Network Advertising Initiative, the Digital Advertising Alliance, and the European Digital Advertising Alliance.

  Please note you must separately opt out in each browser and on each device.

**Your Privacy Rights.** In accordance with applicable law, you may have the right to:

- Request Access to or Portability of Your Personal Information;
- Request Correction of Your Personal Information;
- Request Deletion of Your Personal Information;
- Request Restriction of or Object to Our Processing of Your Personal Information; and
- Withdraw Your Consent to Our Processing of Your Personal Information. Please note that your withdrawal will take effect only for future processing and will not affect the lawfulness of processing before the withdrawal.

If you would like to exercise any of these rights, please contact us as set forth in "Contact Us" below.

We will process such requests in accordance with applicable laws.

If your personal information is subject to the applicable data protection laws of the European Economic Area or the United Kingdom, you have the right to lodge a complaint with the competent supervisory authority if you believe that our processing of your personal information violates applicable law.

## 6. INTERNATIONAL TRANSFERS OF PERSONAL INFORMATION

All personal information processed by us may be transferred, processed, and stored anywhere in the world, including, but not limited to, the United States or other countries, which may have data protection laws that are different from the laws where you live. These countries may or may not have adequate data protection laws as defined by the data protection authority in your country.

If we transfer personal information from the European Economic Area, Switzerland, and/or the United Kingdom to a country that does not provide an adequate level of protection under applicable data protection laws, one of the safeguards we may use to support such transfer is the EU Standard Contractual Clauses.

For more information about the safeguards we use for international transfers of your personal information, please contact us as set forth below.

## 7. RETENTION OF PERSONAL INFORMATION

We store the personal information we collect as described in this Privacy Notice for as long as you use the Services, or as long as necessary to fulfill the purpose(s) for which it was collected, or as long as necessary to pursue our business purposes.

To determine the appropriate retention period for personal information, we may consider applicable legal requirements; the amount, nature, and sensitivity of the personal information; certain risk factors; the purposes for which we process your personal information; and whether we can achieve those purposes through other means.

## 8. SUPPLEMENTAL NOTICE FOR EU/UK GDPR

This Supplemental Notice for EU/UK GDPR applies only to our processing of personal information that is subject to the EU or UK General Data Protection Regulation.

In some cases, providing personal information may be a requirement under applicable law, a contractual requirement, or a requirement necessary to enter into a contract. If you choose not to provide personal information in cases where it is required, we will inform you of the consequences at the time of your refusal to provide the personal information.

## 9. CHILDREN\\'S PERSONAL INFORMATION

The Services are not directed to children under 13 (or other age as required by local law outside the United States), and we do not knowingly collect personal information from children.

If you are a parent or guardian and believe that your child has uploaded personal information to the Services in violation of applicable law, you may contact us as described in "Contact Us" below.

## 10. CONTACT US

Fifth Door is the controller of the personal information we process under this Privacy Notice.

If you have any questions about our privacy practices or this Privacy Notice, or to exercise your rights as detailed in this Privacy Notice, please contact us at: accounts@fifthdoor.com.`;

  await db
    .updateTable("legal_document_versions")
    .set({ content: tosContent })
    .where("doc_type", "=", "tos")
    .execute();

  await db
    .updateTable("legal_document_versions")
    .set({ content: privacyContent })
    .where("doc_type", "=", "privacy")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Re-add current_version column if it was dropped
  const hasCurrentVersion = await sql<{ exists: boolean }>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'legal_document_versions' AND column_name = 'current_version'
    )`.execute(db);
  if (!hasCurrentVersion.rows[0]?.exists) {
    await db.schema
      .alterTable("legal_document_versions")
      .addColumn("current_version", "text", (col) => col.notNull().defaultTo(""))
      .execute();
  }

  // Restore doc_type as PK if id column exists (delete extra rows first)
  const hasId = await sql<{
    exists: boolean;
  }>`SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'legal_document_versions' AND column_name = 'id')`.execute(
    db,
  );
  if (hasId.rows[0]?.exists) {
    await sql`DELETE FROM legal_document_versions WHERE id NOT IN (SELECT MIN(id) FROM legal_document_versions GROUP BY doc_type)`.execute(
      db,
    );
    await sql`DROP INDEX IF EXISTS idx_legal_doc_type_effective_at`.execute(db);
    await sql`ALTER TABLE legal_document_versions DROP COLUMN id`.execute(db);
    await sql`ALTER TABLE legal_document_versions ADD PRIMARY KEY (doc_type)`.execute(db);
  }

  // Drop new check constraint, rename doc_type back, restore old constraint
  await sql`ALTER TABLE legal_document_versions DROP CONSTRAINT legal_document_versions_doc_type_check`.execute(
    db,
  );

  await db
    .updateTable("legal_document_versions")
    .set({ doc_type: "privacyPolicy" })
    .where("doc_type", "=", "privacy")
    .execute();

  await sql`ALTER TABLE legal_document_versions ADD CONSTRAINT legal_document_versions_doc_type_check CHECK (doc_type IN ('tos', 'privacyPolicy'))`.execute(
    db,
  );

  // Restore document_url column if it was dropped
  const hasDocUrl = await sql<{ exists: boolean }>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'legal_document_versions' AND column_name = 'document_url'
    )`.execute(db);
  if (!hasDocUrl.rows[0]?.exists) {
    await db.schema
      .alterTable("legal_document_versions")
      .addColumn("document_url", "text", (col) => col.notNull().defaultTo(""))
      .execute();
  }

  // Drop content column
  await db.schema.alterTable("legal_document_versions").dropColumn("content").execute();
}
