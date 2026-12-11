# Rolling Local on the shared Ahara Cognito pool (ahara/INTEGRATION.md, Step 6).
#
# Operators sign up and sign in on the pool's managed login pages from the site, the iOS app and
# the Android app, through one public PKCE client. The ahara-auth app registry entry
# `rolling-local` registers the API's origin as a resource server, so tokens requested with
# `resource = auth_resource` carry it as aud. The operator ALB rule requires that aud,
# `rolling-local` in ahara_apps, and an access token.

locals {
  site_origin     = "https://${local.site}"
  auth_resource   = "https://${local.api}"
  cognito_app_key = "rolling-local"
  login_origin    = "https://${module.ctx.cognito.domain}"
  operator_routes = ["${local.site_origin}/register", "${local.site_origin}/admin"]

  auth_claims = [
    { name = "aud", format = "single-string", values = [local.auth_resource] },
    { name = "ahara_apps", format = "string-array", values = [local.cognito_app_key] },
    { name = "token_use", format = "single-string", values = ["access"] },
  ]
}

module "cognito_app" {
  source              = "git::https://github.com/chris-arsenault/ahara-tf-patterns.git//modules/cognito-app"
  name                = "${local.prefix}-app"
  cognito             = module.ctx.cognito
  public_oauth_client = true
  callback_urls       = concat(local.operator_routes, [local.mobile_route])
  logout_urls         = local.operator_routes
}

# The pool trigger maps this client to the `rolling-local` registry entry. ahara-infra folds every
# /ahara/auth-trigger/clients/* parameter into the client map and gives each hosted-login client
# its managed login branding on its next apply.
resource "aws_ssm_parameter" "cognito_client" {
  name  = "/ahara/auth-trigger/clients/${local.cognito_app_key}"
  type  = "String"
  value = module.cognito_app.client_id
}

# The owner administers registrations at /admin. ahara-infra publishes the owner's subject.
data "aws_ssm_parameter" "owner_subject" {
  name = "/ahara/cognito/owner-subject"
}
