import { z } from 'zod';
import { isValidEmailOrTenDigitPhone, isValidIndianPhone } from './utils';

const indianPhoneField = z
  .string()
  .trim()
  .refine((val) => isValidIndianPhone(val), {
    message: 'Mobile number must be exactly 10 digits',
  });

const identifierField = z
  .string()
  .trim()
  .min(1, 'Please enter an email (with @) or a 10-digit mobile number')
  .refine((val) => isValidEmailOrTenDigitPhone(val), {
    message: 'Enter a valid email containing @ or an exact 10-digit mobile number',
  });

const strongPasswordField = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(100, 'Password is too long')
  .refine((val) => /[A-Za-z]/.test(val) && /\d/.test(val), {
    message: 'Password must include both letters and numbers',
  });

export const loginSchema = z.object({
  identifier: identifierField,
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerCustomerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please enter a valid email address containing @'),
  password: strongPasswordField,
  phone: indianPhoneField,
});

export const registerSellerSchema = z.object({
  name: z.string().min(2, 'Full name is required').max(80),
  email: z.string().trim().email('Valid business email containing @ is required'),
  password: strongPasswordField,
  phone: indianPhoneField.optional(),
  storeName: z.string().min(3, 'Store name must be at least 3 characters').max(80),
  description: z.string().min(10, 'Store description must be at least 10 characters').max(1000),
  bankAccount: z.object({
    accountHolder: z.string().min(2, 'Account holder name is required'),
    bankName: z.string().min(2, 'Bank name is required'),
    accountNumber: z.string().min(5, 'Account number is required'),
    routingNumber: z.string().min(4, 'IFSC / Routing code is required'),
  }),
});

export const forgotPasswordSchema = z.object({
  identifier: identifierField,
});

export const verifyOtpSchema = z.object({
  identifier: identifierField,
  code: z.string().regex(/^\d{6}$/, 'Enter a valid 6-digit verification code'),
  purpose: z
    .enum([
      'EMAIL_VERIFICATION',
      'PASSWORD_RESET',
      'LOGIN_VERIFICATION',
      'CHANGE_EMAIL',
      'CHANGE_PASSWORD',
      'SECURITY_VERIFICATION',
    ])
    .default('PASSWORD_RESET'),
});

export const resetPasswordSchema = z
  .object({
    resetToken: z.string().min(10, 'Reset token is required'),
    newPassword: strongPasswordField,
    confirmPassword: z.string().min(8, 'Confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(6, 'Current password is required'),
    newPassword: strongPasswordField,
    confirmPassword: z.string().min(8, 'Confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const productSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(150),
  description: z.string().min(10, 'Description must be at least 10 characters').max(4000),
  price: z.number().positive('Price must be greater than 0'),
  originalPrice: z.number().positive().optional(),
  stock: z.number().int().min(0, 'Stock cannot be negative'),
  categoryId: z.string().min(1, 'Please select a category'),
  images: z.array(z.string().min(1)).min(1, 'At least one product image is required'),
});

export const productUpdateSchema = productSchema.partial();

export const checkoutAddressSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  street: z.string().min(5, 'Street address is required'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  postalCode: z.string().regex(/^\d{6}$/, 'Enter a valid 6-digit Indian PIN code'),
  country: z.string().default('India'),
  phone: indianPhoneField,
});

export const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1, 'Order must contain at least one item'),
  shippingAddress: checkoutAddressSchema,
  paymentMethod: z.string().min(2).max(100),
  couponCode: z.string().optional().nullable(),
});

export const contactSchema = z.object({
  name: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  phone: z.string().optional(),
  subject: z.string().min(3, 'Subject must be at least 3 characters'),
  category: z
    .enum([
      'General Inquiry',
      'Order Support',
      'Seller Support',
      'Payment Issue',
      'Return / Refund',
      'Technical Support',
      'Business Partnership',
      'Other',
    ])
    .default('General Inquiry'),
  message: z
    .string()
    .min(10, 'Message must be at least 10 characters')
    .max(2000, 'Message cannot exceed 2000 characters'),
});

export const updateContactStatusSchema = z.object({
  id: z.string().min(1, 'Message ID is required'),
  status: z.enum(['NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
});

export const productQuestionSchema = z.object({
  question: z.string().min(5, 'Question must be at least 5 characters').max(500),
});

export const productReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(5, 'Review must be at least 5 characters').max(1500),
});
