import User from '../model/user.model.js';
import jwt from 'jsonwebtoken';
import { signupSchema, loginSchema } from '../schemas/auth.schema.js';

export const createUser = async (req,res)=>{
    try {
        const validationResult = signupSchema.safeParse(req.body);
        
        if (!validationResult.success) {
            return res.status(400).json({ 
                success: false,
                error: 'Invalid request schema'
            });
        }

        const { name, email, password, role } = validationResult.data;

        const existingUser = await User.findOne({email});
        if(existingUser){
            return res.status(400).json({success: false, error: 'Email already exists'});
        }
        const newUser = await User.create({name, email, password: password, role});
        const userData = {
            _id: newUser._id,
            name: newUser.name,
            email: newUser.email,
            role: newUser.role
        };
        return res.status(201).json({success: true, data: userData});
    } catch (error) {
        return res.status(500).json({message: 'Failed to create user', error: error.message});
    }
}

export const loginUser = async (req,res)=>{
    try {

        const validationResult = loginSchema.safeParse(req.body);
        
        if (!validationResult.success) {
            return res.status(400).json({ 
                success: false,
                error: 'Invalid request schema'
            });
        }

        const { email, password } = validationResult.data;
        
        const user = await User.findOne({email});
        if(!user){
            return res.status(400).json({success: false, error: 'Invalid email or password'});
        }
        const isPasswordValid = await user.comparePassword(password);
        if(!isPasswordValid){
            return res.status(400).json({success: false, error: 'Invalid email or password'});
        }
        const token = jwt.sign({userId: user._id, role: user.role}, process.env.JWT_SECRET, {expiresIn: '1h'});
        return res.status(200).json({success: true, data: { token }});
    } catch (error) {
        return res.status(500).json({message: 'Failed to login', error: error.message});
    }
}

export const getUser = async (req, res) => {
    try {
        
        const user = req.user;
        
        const userData = {
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
        };
        
        return res.status(200).json({ success: true, data: userData });
    } catch (error) {
        return res.status(500).json({ message: 'Failed to get user', error: error.message });
    }
}

export const getStudents = async (req, res) => {
    try {
        const students = await User.find({ role: 'student' })
            .select('_id name email')
            .lean();

        return res.status(200).json({
            success: true,
            data: students
        });
    } catch (error) {
        return res.status(500).json({ 
            message: 'Failed to get students', 
            error: error.message 
        });
    }
}