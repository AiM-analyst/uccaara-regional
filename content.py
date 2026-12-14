"""Original copy for the Uccaara regional editions."""

ROLES = (
    ("receptionist", "AI receptionist", "Route incoming calls, answer routine questions and book into an approved calendar."),
    ("property-sales", "Property sales", "Capture a buyer’s requirements and arrange a viewing or an agent callback."),
    ("legal-intake", "Legal intake", "Collect initial enquiry details and pass the matter to the appropriate person for review."),
    ("dental", "Dental coordinator", "Handle routine booking requests and pass questions about care to practice staff."),
    ("service-advisor", "Service adviser", "Collect job details, look up approved information and agree the next step."),
    ("customer-support", "Customer support", "Resolve supported enquiries and give the next adviser a clear summary when escalation is needed."),
    ("collections", "Collections", "Route account enquiries within an approved script and hand disputes or sensitive cases to staff."),
    ("sdr", "Sales development", "Qualify interest, record useful context and schedule an agreed follow-up."),
    ("recruitment", "Recruitment coordination", "Arrange interviews and route candidate queries to a recruiter."),
)

FAQ = (
    ("What is Uccaara?", "Uccaara helps teams configure voice workflows that can answer calls, capture information and carry out approved steps in business systems."),
    ("What is Boxster?", "Boxster is the AI employee on the Uccaara platform. It can be configured for roles such as reception, customer support and sales."),
    ("How quickly can a team start?", "A template gives you a starting point. Live release depends on the workflow, integrations, language review, escalation rules and approvals."),
    ("Which languages can I use?", "Discuss your target callers, languages and pronunciation needs in discovery. Test the exact vocabulary and handoff behaviour before rollout."),
    ("Can a person take over?", "A workflow can transfer a call, schedule a callback or route a task to a person with a summary. Set the triggers and escalation owner before release."),
    ("Can I connect my current tools?", "Uccaara can work with supported connectors and approved interfaces such as APIs and webhooks. Confirm which actions are available for your stack."),
    ("What does the Studio preview do?", "Try a voice conversation with Boxster in your browser, or explore the recorded examples and transcripts."),
    ("How is pricing structured?", "Starter and Growth have monthly reference prices. Enterprise is scoped to the deployment, integrations and support required. See the local pricing page for estimates."),
    ("Can we request a security review?", "Yes. Identify the workflow and deployment you are evaluating so the review can focus on relevant controls and evidence."),
)

# Each entry contains a navigation label, title, description, sections and related pages.
PAGES = {
    "what-is-uccaara": ("What is Uccaara?", "A voice workflow platform for business teams", "Understand how Uccaara and Boxster turn customer calls into approved actions and clear handoffs.", [
        ("From a call to a result", "Boxster gathers what the caller needs, then takes the next permitted action. That might be a booking, a note in the CRM or a callback for a person."),
        ("Configured around the work", "Start with one routine call. Tell Boxster what information it can use and where to send the result."),
        ("People own the exceptions", "Define when a person should take over and give them the conversation context they need to continue."),
    ], ["platform", "boxster", "studio"]),
    "platform": ("Platform", "Configure a voice workflow around your business", "Set Boxster’s role, approved information, connected tools and human handoffs before running a voice workflow.", [
        ("Define the job", "Choose an outcome your team can check, such as a confirmed appointment or a complete enquiry record."),
        ("Set the boundaries", "Specify the approved information, the actions Boxster can take and the situations it must hand to a person."),
        ("Connect and test", "Map each output to an owner or system. Test missing information, unexpected questions and unavailable integrations."),
    ], ["workflow-templates", "integrations", "studio"]),
    "workflow-templates": ("Playbooks", "Boxster workflow playbooks", "Use a starting workflow for reception, support, sales or recruitment and adapt it to your own systems and rules.", [
        ("Start with reception", "Decide which calls to answer, which details to collect and what should happen when a caller needs an adviser."),
        ("Scope a support or sales workflow", "Write the questions that distinguish a routine request from an exception. Define where the conversation summary belongs."),
        ("Test the difficult calls", "Run through interruptions, missing information and requests outside the approved scope. Review each result with the team that owns it."),
    ], ["boxster", "guides", "studio"]),
    "integrations": ("Integrations", "Connect your voice workflows to business systems", "Plan how Boxster reads approved context and returns bookings, CRM updates, support tickets and follow-up tasks.", [
        ("Customer systems", "Review your CRM or help desk setup. Uccaara lists Salesforce, HubSpot, Zoho and Freshdesk among the systems it can discuss for a workflow."),
        ("Calendars and communications", "Check availability in the appropriate calendar, then route agreed messages to the right channel. Published examples include Google Calendar, Microsoft 365, Twilio and WhatsApp."),
        ("Custom systems and recovery", "Use approved APIs or other agreed interfaces for internal tools. Define what happens if a lookup fails or an update would duplicate a record."),
    ], ["enterprise/integrations", "platform", "contact"]),
    "enterprise": ("Enterprise", "Enterprise voice automation with human oversight", "Scope a Boxster deployment around existing systems, access, operating rules and the people who own the workflow.", [
        ("Plan a custom workflow", "Map the terminology, approvals, information sources and handoffs in one real process."),
        ("Agree on governance", "Identify data boundaries, integration permissions, monitoring and the owner of operational changes."),
        ("Move from pilot to service", "Choose measurable pilot checks, agree on support responsibilities and define when the flow is ready to expand."),
    ], ["enterprise/custom-business-flow-applications", "enterprise/security", "enterprise/integrations", "enterprise/deployment-and-support"]),
    "enterprise/custom-business-flow-applications": ("Custom applications", "Custom business voice applications", "Plan a Boxster workflow around the language, approvals, data and systems your team uses.", [
        ("Map the operating process", "Review representative calls, what staff actually do after each call and where decisions require approval."),
        ("Define the application boundary", "List permitted actions, authoritative information and the records that a completed call must produce."),
        ("Test with operators", "Rehearse the outcome and the exception path with the people responsible for the live service."),
    ], ["enterprise/integrations", "enterprise/deployment-and-support", "contact"]),
    "enterprise/security": ("Enterprise security", "Security and governance for enterprise voice workflows", "Prepare a deployment-specific review of access, recording, retention, changes and incident ownership.", [
        ("Scope access and data", "Document required caller information, account permissions and the approved systems for each action."),
        ("Agree on operational controls", "Review how consent prompts, logging, retention, releases and incidents should be handled for your workflow."),
        ("Request evidence", "Ask for documentation that covers the proposed service, configuration and review period."),
    ], ["security", "enterprise/deployment-and-support", "contact"]),
    "enterprise/integrations": ("Enterprise integrations", "Design enterprise integrations around the system of record", "Map event triggers, source data, approved writes and recovery in a Boxster voice workflow.", [
        ("Map the event and owner", "Name the event that starts work, the source of truth and the system or person responsible for the outcome."),
        ("Choose the interface", "Agree on APIs, webhooks or another supported pattern based on latency, access and reliability requirements."),
        ("Prepare for failures", "Review how to detect a failed action, avoid duplication and pass enough context to an operator for recovery."),
    ], ["integrations", "enterprise/security", "contact"]),
    "enterprise/deployment-and-support": ("Deployment and support", "Plan a voice workflow from pilot to production", "Prepare pilots, release checks, support responsibilities and escalation for a managed voice workflow.", [
        ("Start with a bounded pilot", "Agree on the call type, eligible users, expected outcomes and the measures used to decide whether to proceed."),
        ("Prepare the release", "Train staff on handoffs, define rollback triggers and verify the integrations at the start of each rollout."),
        ("Give support an owner", "Document how people report issues, which team responds and how changes are reviewed after launch."),
    ], ["enterprise/security", "enterprise/custom-business-flow-applications", "contact"]),
    "resources": ("Resources", "Resources for planning a Boxster workflow", "Find playbooks, implementation guides, documentation, terminology and answers to common questions.", [
        ("Choose a starting point", "Use a playbook to define a repeatable task, then read the guides to plan the conversation and test the outcome."),
        ("Prepare for operation", "Consult the documentation, glossary and security overview to agree who owns data, handoffs and exceptions."),
    ], ["workflow-templates", "guides", "docs", "glossary", "faq", "blog", "case-studies"]),
    "case-studies": ("Case studies", "Uccaara case studies", "See the criteria Uccaara uses for publishing customer workflows, measurement and documented outcomes.", [
        ("Current publication status", "Uccaara’s public site currently lists no customer case studies."),
        ("What a case study should show", "A useful case study describes the starting point, the workflow and controls, the measurement method and the limitations of the results."),
    ], ["guides", "contact"]),
    "guides": ("Guides", "Guides to designing and testing AI voice workflows", "Plan your first workflow, prepare the conversation and decide how to evaluate the pilot.", [
        ("Select one workflow", "Look for a repeatable call with a clear outcome and an accountable owner."),
        ("Write instructions for the conversation", "Document the required questions, permitted claims, approved sources and points of escalation."),
        ("Test before launch", "Rehearse difficult calls and verify both the approved action and the record that staff receive."),
    ], ["blog/plan-your-first-voice-workflow", "docs", "workflow-templates"]),
    "blog": ("Journal", "Uccaara journal", "Read practical notes on voice workflow design, rollout and operations.", [
        ("Implementation notes", "The journal focuses on practical choices teams can test in their own workflows."),
    ], ["blog/plan-your-first-voice-workflow", "guides", "resources"]),
    "blog/plan-your-first-voice-workflow": ("Planning guide", "How to plan your first AI voice workflow", "Choose a bounded call type, map handoffs and define success before a voice automation pilot.", [
        ("Pick a call with a clear end point", "Consider appointment changes. A successful call ends with a confirmed time, a record of the change or an actionable callback request."),
        ("Write down what the assistant may do", "Name the calendar it can use, which fields it can update and what should happen when it cannot match the booking."),
        ("Measure what happens after the call", "Review missed exceptions, incomplete fields and duplicate actions alongside the volume of calls processed. Give staff a way to report what the numbers miss."),
    ], ["guides", "workflow-templates", "enterprise/deployment-and-support"]),
    "glossary": ("Glossary", "AI voice workflow glossary", "Understand common terms for voice assistants, outcomes, approved actions, handoffs and pilot review.", [
        ("Voice workflow", "The rules and steps that turn a call into a business outcome."),
        ("System of record", "The authoritative system for a booking, customer record, support issue or other business information."),
        ("Human handoff", "Transferring a call or assigning a follow-up to a person with the context needed to continue."),
        ("Guardrail", "A rule that limits what information the workflow can use or what action it may take."),
    ], ["guides", "security", "faq"]),
    "docs": ("Documentation", "Configure, test and operate a Boxster workflow", "Use a practical checklist for call inputs, instructions, integrations, deployment and operations.", [
        ("Prepare", "Document input fields, approved language and the person who owns each outcome."),
        ("Test", "Run sample calls against normal and exception scenarios. Inspect transcripts, actions and records."),
        ("Operate", "Review unresolved calls, integration failures and changes in the language callers use. Record who approves workflow updates."),
    ], ["guides", "studio", "enterprise/deployment-and-support"]),
    "about": ("About", "About Uccaara", "Learn about Uccaara, its Boxster AI employee and its focus on voice workflows with clear human accountability.", [
        ("The product", "Uccaara works on voice workflows that carry a conversation through to an approved action."),
        ("The company", "Uccaara is a product of EWall Solutions Pvt. Ltd."),
    ], ["what-is-uccaara", "careers", "partners", "contact"]),
    "careers": ("Careers", "Careers at Uccaara", "Learn about the work behind Uccaara and where to enquire about future opportunities.", [
        ("The work", "Uccaara brings together product, engineering, design and customer operations to build voice workflows."),
        ("Open roles", "Uccaara’s public website currently lists no vacancies. Contact the team about future opportunities."),
    ], ["about", "contact"]),
    "partners": ("Partners", "Work with Uccaara", "Discuss potential technology, implementation, consultancy and referral collaboration.", [
        ("Start with a shared use case", "Describe the customer problem, the systems involved and the contribution each team can make."),
        ("Agree on ownership", "Clarify who handles implementation, customer support, changes and any referral terms before starting."),
    ], ["enterprise", "integrations", "contact"]),
    "security": ("Security", "Security and trust for AI voice workflows", "Review permissions, data scope, call handling and evidence for a specific Uccaara deployment.", [
        ("Use only the data the workflow needs", "Identify which fields are required for the stated purpose and which systems the workflow can read or update."),
        ("Keep actions accountable", "Review approved instructions, logging and human escalation. Agree on how failures are identified and handled."),
        ("Evaluate the proposed deployment", "Ask for evidence on the scope, configuration and time period you need to assess."),
    ], ["enterprise/security", "privacy", "contact"]),
    "privacy": ("Privacy", "Uccaara website privacy overview", "Review how this website handles enquiry details and browser preferences, and find Uccaara’s published privacy overview.", [
        ("Enquiries and preferences", "The contact screen prepares an email for you to send. The animation setting is stored in your browser. Hosting providers may process routine request information to serve the site."),
        ("Studio privacy", "If you start a live Boxster demo and allow microphone access, ElevenLabs processes the audio to hold the conversation. The demo agents are configured without voice recording and with zero retention. The Studio displays the transcript for the current session. Use fictional details in the demo."),
        ("The published policy", "Read Uccaara’s existing overview for more on enquiries, retention and privacy requests."),
    ], ["security", "contact"]),
    "terms": ("Terms", "Website terms", "Find Uccaara’s published website terms and information about separate product agreements.", [
        ("Website and service terms", "The public website describes product capabilities and provides examples. Service scope and deployment terms belong in the applicable agreement."),
        ("The published terms", "Read Uccaara’s existing website terms for its information-use and acceptable-use provisions."),
    ], ["privacy", "contact"]),
}

SAMPLES = (
    ("receptionist", "Reception", "I need to change tomorrow’s appointment.", {
        "uk": "Of course, I can help with that. What name is the appointment under? I’ll check what other times are free.",
        "eu": "Sure, let’s find a time that works for you. Do you have your booking reference handy?",
    }),
    ("support", "Customer support", "Can someone help me with a delayed order?", {
        "uk": "That’s frustrating. Let me see where it’s got to. What’s your order number? If there’s no update, I’ll ask our support team to take a look.",
        "eu": "Sorry it’s taking a while. Let me check on that for you. What’s your order number, and which country is it being delivered to?",
    }),
    ("sales", "Sales enquiry", "Can I speak to someone about a demo?", {
        "uk": "Absolutely. What sort of calls would you like help with? I can pass that on so the team can show you a demo that fits.",
        "eu": "Happy to set that up. Which countries does your team support, and what sort of calls would you like us to walk through?",
    }),
)
