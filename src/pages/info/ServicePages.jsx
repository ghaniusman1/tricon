import { useState } from 'react'
import { Link } from 'react-router-dom'
import InfoLayout from '../../components/InfoLayout.jsx'
import Accordion from '../../components/Accordion.jsx'
import InfoForm from '../../components/InfoForm.jsx'
import Steps from '../../components/Steps.jsx'
import Sections from '../../components/Sections.jsx'

const FAQ = [
  ['How do I place an order?', 'Add items to your cart, open the cart and press Checkout. Enter your delivery details and choose a payment method.'],
  ['Which payment methods do you accept?', 'Visa, Mastercard, PayPal and Cash on Delivery (COD) in supported areas.'],
  ['How long does delivery take?', 'Most orders arrive in 5–12 business days. Free shipping applies to orders over US $10.'],
  ['Can I change or cancel my order?', 'Yes, as long as it has not shipped. Contact us with your order number as soon as possible.'],
  ['What if my item is damaged or wrong?', 'Open a dispute within 15 days of delivery and we will arrange a refund or replacement.'],
]

export const Help = () => (
  <InfoLayout title="Help center" intro="Quick answers to the most common questions.">
    <Accordion items={FAQ} />
    <p className="info-note">Still need help? <Link to="/contact">Contact us</Link></p>
  </InfoLayout>
)

const TRACK_STEPS = ['Order placed', 'Packed', 'Shipped', 'Out for delivery', 'Delivered']

export const TrackOrder = () => (
  <InfoLayout title="Track your order" intro="Enter your order number and the email used at checkout.">
    <InfoForm
      button="Track"
      fields={[
        { name: 'order', placeholder: 'Order number' },
        { name: 'email', placeholder: 'Email', type: 'email' },
      ]}
      done={(v) => (
        <div className="track">
          <p className="info-note">Order <b>#{v.order}</b> — live tracking will appear here once orders are connected to the backend.</p>
          <Steps steps={TRACK_STEPS} current={2} />
        </div>
      )}
    />
  </InfoLayout>
)

export const Returns = () => (
  <InfoLayout title="Returns & refunds" intro="Not happy? Return it within 30 days.">
    <Sections sections={[
      { title: 'Return policy', list: [
        'Items can be returned within 30 days of delivery.',
        'Products must be unused and in original packaging.',
        'Some items (underwear, perishables, custom orders) are non-returnable.',
      ] },
      { title: 'How to return', ordered: true, list: [
        'Contact us with your order number and reason.',
        'We send you a return label or instructions.',
        'Ship the item back and we refund within 5–7 business days of receiving it.',
      ] },
    ]} />
    <p className="info-note">Refunds go to your original payment method. Problem with an order? <Link to="/dispute">Open a dispute</Link>.</p>
  </InfoLayout>
)

export const Dispute = () => (
  <InfoLayout title="Open a dispute" intro="Item not received, damaged or not as described? Tell us what happened.">
    <InfoForm
      button="Submit dispute"
      done="Dispute submitted. We will reply by email within 2 business days."
      fields={[
        { name: 'order', placeholder: 'Order number' },
        { name: 'email', placeholder: 'Email', type: 'email' },
        { name: 'reason', placeholder: 'Reason', type: 'select', options: ['Not received', 'Damaged', 'Not as described', 'Wrong item'] },
        { name: 'details', placeholder: 'Describe the problem', type: 'textarea' },
      ]}
    />
  </InfoLayout>
)

export const Contact = () => (
  <InfoLayout title="Contact us" intro="Our team is available 24/7. We usually reply within a day.">
    <InfoForm
      button="Send message"
      done="Message sent. Thank you — we'll be in touch soon."
      fields={[
        { name: 'name', placeholder: 'Your name' },
        { name: 'email', placeholder: 'Email', type: 'email' },
        { name: 'message', placeholder: 'How can we help?', type: 'textarea' },
      ]}
    />
  </InfoLayout>
)
