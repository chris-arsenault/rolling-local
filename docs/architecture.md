# Rolling Local design reference

The architecture canvas covers the operator app, location sharing, and public discovery. The registration canvas shows the direct operator entry, shared Ahara account sign-up, truck review, manual entry, and the public About page.

The deployment design routes the operator API and public discovery reads through Ahara’s shared application load balancer to Lambda functions in the shared VPC. CloudFront serves path-specific link previews and the React shell through Ahara’s OG server. Built assets and menu photos come from private S3. See [Ahara hosting](backlog.md#ahara-hosting) for the platform integration requirements.

| Diagram | Rendered PNG | Editable Arconis |
| --- | --- | --- |
| Architecture and operator/consumer UI | [PNG](diagrams/food-truck-discovery.png) | [Source](diagrams/food-truck-discovery.arconis) |
| Truck registration, administration, and About | [PNG](diagrams/truck-registration.png) | [Source](diagrams/truck-registration.arconis) |

Publication writes the truck’s menu pointer and a queued extraction in one DynamoDB transaction. DynamoDB Streams invokes a Lambda for each new or explicitly retried job. The worker reads the sanitized JPEG from S3, sends its bytes to OpenAI GPT-6.2 Sol on Amazon Bedrock, and validates the returned menu items. A revision check protects operator corrections. Exhausted stream retries go to an SQS failure queue. The public catalog joins approved listings to their current menu, independently of live location updates.

## Regenerate a diagram

In a local Arconis canvas, use **File → Import document** to open the `.arconis` source. Show all layers, clear the selection, and use **File → Export PNG**. Save each PNG next to its editable source with the same base name.
